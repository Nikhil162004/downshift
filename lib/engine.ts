import {
  MODELS,
  MODEL_IDS,
  getModel,
  type ModelId,
  type ModelInfo,
} from "./models";
import {
  TASK_TYPE_INFO,
  TIER_RANK,
  qualifies,
  qualifiesRelaxed,
  tierFor,
  tierLabel,
  type QualityRequirement,
  type TaskType,
  type Tier,
} from "./tiers";
import type { WorkloadLine } from "./workload";

/**
 * Cost engine — deterministic, pure, no I/O. Everything is USD per month.
 *
 * Waterfall order (each lever prices ONLY the residual left by the previous
 * one, so no dollar is counted twice):
 *
 *   1. Downgrade      — swap the whole line to the cheapest model that clears
 *                       the user's quality bar for the task.
 *   2. Routing        — move the "easy" share of requests to a cheaper
 *                       (relaxed-bar) model. Priced on the post-downgrade model.
 *   3. Caching        — repeated-prefix input tokens billed at the provider's
 *                       cache-read rate (and cache-write rate where charged).
 *   4. Batch          — batchable share of requests billed at the model's
 *                       batch/off-peak factor.
 *   5. Committed      — Meterline's flat 20% off list price, applied last,
 *                       on what remains.
 *
 * Invariant (tested): sum of per-lever savings === current − optimised.
 */

export const METERLINE_DISCOUNT = 0.2;
/**
 * Providers with cache-write charges (including OpenAI and Anthropic) charge a premium
 * to WRITE the cache. We assume one write per 10 requests sharing a prefix
 * (5-minute TTL, steady traffic: write once, reuse nine times).
 */
export const CACHE_WRITES_EVERY_N_REQUESTS = 10;

export interface LeverStep {
  lever: LeverId;
  label: string;
  /** Monthly cost after this step, for the line (or report). */
  after: number;
  /** Monthly saving attributed to this step (>= 0). */
  saving: number;
  /** One-line explanation shown in UI and used in tests/debug. */
  note: string;
}

export type LeverId = "downgrade" | "routing" | "caching" | "batch" | "committed";

export const LEVER_LABELS: Record<LeverId, string> = {
  downgrade: "Model downgrade",
  routing: "Smart routing",
  caching: "Prompt caching",
  batch: "Batch / off-peak",
  committed: "Meterline committed capacity (−20%)",
};

export interface ModelOption {
  model: ModelId;
  name: string;
  provider: string;
  tier: Tier;
  tierLabel: string;
  /** Monthly cost of this line on this model at list prices (no cache/batch). */
  monthlyCost: number;
  /** vs current model, negative = cheaper. */
  deltaVsCurrent: number;
  tradeoff: string;
}

export interface LineAnalysis {
  lineId: string;
  name: string;
  task: TaskType;
  taskLabel: string;
  quality: QualityRequirement;
  currentModel: ModelId;
  currentModelName: string;
  effectiveModel: ModelId;
  effectiveModelName: string;
  currentMonthlyCost: number;
  /** Post-lever monthly cost (before Meterline's committed discount). */
  preCommittedCost: number;
  optimizedMonthlyCost: number;
  monthlySavings: number;
  annualSavings: number;
  steps: LeverStep[];
  /** True when the line is already on the cheapest qualifying model. */
  alreadyOptimal: boolean;
  /** True when the current model does not meet the stated quality bar. */
  belowQualityBar: boolean;
  downgrade: {
    applied: boolean;
    targetModel: ModelId;
    targetName: string;
    targetTier: Tier;
    saving: number;
    reason: string;
  };
  routing: {
    applied: boolean;
    share: number;
    targetModel: ModelId | null;
    targetName: string | null;
    saving: number;
    note: string;
  };
  caching: {
    saving: number;
    note: string;
  };
  batch: {
    saving: number;
    note: string;
  };
  committed: {
    saving: number;
    note: string;
  };
  /** Up to three cheapest qualifying models for this line, best first. */
  topOptions: ModelOption[];
  /** One-sentence reason for the recommended change. */
  reason: string;
}

export interface LeverTotal {
  lever: LeverId;
  label: string;
  saving: number;
}

export type SavingsBand = "high" | "normal" | "efficient";

export interface Report {
  lines: LineAnalysis[];
  currentMonthlyCost: number;
  optimizedMonthlyCost: number;
  monthlySavings: number;
  annualSavings: number;
  savingsPercent: number;
  leverTotals: LeverTotal[];
  band: SavingsBand;
  headline: string;
  subhead: string;
  /** Which models appear anywhere in the input. */
  modelsUsed: ModelId[];
}

// ───────────────────────────── token math ─────────────────────────────

/** Rate schedules for documented long-context thresholds. All tokens in a
 * request use the applicable tier, not just the tokens above the threshold. */
function pricingForInput(model: ModelId, inputTokens: number) {
  const p = getModel(model).pricing;
  if (getModel(model).provider === "openai" && inputTokens > 272_000) {
    return { ...p, inputPerM: p.inputPerM * 2, outputPerM: p.outputPerM * 1.5,
      cachedInputPerM: p.cachedInputPerM == null ? undefined : p.cachedInputPerM * 2,
      cacheWritePerM: p.cacheWritePerM == null ? undefined : p.cacheWritePerM * 2 };
  }
  if (model === "claude-haiku-5.5" && inputTokens > 100_000) {
    return { ...p, inputPerM: p.inputPerM * 5, outputPerM: p.outputPerM * 5,
      cachedInputPerM: p.cachedInputPerM == null ? undefined : p.cachedInputPerM * 5,
      cacheWritePerM: p.cacheWritePerM == null ? undefined : p.cacheWritePerM * 5 };
  }
  return p;
}

/** Cost of `requests` on `model` at list prices, no cache/batch. */
export function listCost(
  model: ModelId,
  requests: number,
  inputTokens: number,
  outputTokens: number,
): number {
  const p = pricingForInput(model, inputTokens);
  return (
    (requests * inputTokens * p.inputPerM) / 1_000_000 +
    (requests * outputTokens * p.outputPerM) / 1_000_000
  );
}

interface CacheResult {
  saving: number;
  note: string;
}

/**
 * Prompt-caching saving for a segment of `requests` on `model`.
 * Zero when the model has no published cache-read rate, the share is 0, or the
 * computed saving would be negative (e.g. write premium exceeds reads).
 */
export function cachingSaving(
  model: ModelId,
  requests: number,
  inputTokens: number,
  cacheableShare: number,
): CacheResult {
  const p = pricingForInput(model, inputTokens);
  if (cacheableShare <= 0 || p.cacheMechanic === "none" || p.cachedInputPerM == null) {
    return { saving: 0, note: "No caching opportunity (no repeated prefix or no published cache rate)." };
  }
  // Prefix length is estimated from the average request. Cache minimums are
  // model-specific; unknown minimums remain an explicit estimate limitation.
  const provider = getModel(model).provider;
  const minPrefix = provider === "openai" ? 1024 : provider === "anthropic" ? 512 : model === "mistral-large-4" ? 64 :
    (model === "gemini-4-carbon" || model === "gemini-4-neon" || model === "gemini-3.8-flash") ? 4096 : 0;
  if (inputTokens * cacheableShare < minPrefix) {
    return { saving: 0, note: `Estimated repeated prefix is below the ${minPrefix}-token cache minimum.` };
  }
  const prefixTokens = requests * cacheableShare * inputTokens;
  const withoutCache = (prefixTokens * p.inputPerM) / 1_000_000;
  let withCache: number;
  let note: string;
  if (p.cacheMechanic === "explicit" && p.cacheWritePerM != null) {
    const writes = requests / CACHE_WRITES_EVERY_N_REQUESTS;
    const writeTokens = writes * cacheableShare * inputTokens;
    const readTokens = prefixTokens - writeTokens;
    withCache =
      (readTokens * p.cachedInputPerM) / 1_000_000 +
      (writeTokens * p.cacheWritePerM) / 1_000_000;
    note = `Cache the repeated prefix: reads at $${p.cachedInputPerM}/1M, writes (1 in ${CACHE_WRITES_EVERY_N_REQUESTS} requests) at $${p.cacheWritePerM}/1M.`;
  } else {
    withCache = (prefixTokens * p.cachedInputPerM) / 1_000_000;
    note = `Cache the repeated prefix: cached input billed at $${p.cachedInputPerM}/1M instead of $${p.inputPerM}/1M.`;
  }
  return { saving: Math.max(0, withoutCache - withCache), note };
}

/** Batch (or DeepSeek off-peak) saving on a residual cost. */
export function batchSaving(model: ModelId, residualCost: number, batchableShare: number): number {
  const f = getModel(model).pricing.batchFactor;
  if (batchableShare <= 0 || f >= 1) return 0;
  return residualCost * batchableShare * (1 - f);
}

// ───────────────────────── candidate selection ─────────────────────────

function costForLine(model: ModelId, line: WorkloadLine): number {
  return listCost(model, line.requestsPerMonth, line.avgInputTokens, line.avgOutputTokens);
}

/**
 * Cheapest models that clear the user's quality bar for this line's task,
 * sorted by monthly cost for this line's token shape. Ties: higher tier wins,
 * then cheaper list input.
 */
export function qualifyingOptions(line: WorkloadLine): ModelOption[] {
  const currentCost = costForLine(line.model, line);
  const candidates = MODEL_IDS.filter((id) => qualifies(id, line.task, line.quality));
  const options: ModelOption[] = candidates.map((id) => {
    const m = getModel(id);
    const tier = tierFor(id, line.task);
    return {
      model: id,
      name: m.name,
      provider: m.provider,
      tier,
      tierLabel: tierLabel(tier),
      monthlyCost: costForLine(id, line),
      deltaVsCurrent: costForLine(id, line) - currentCost,
      tradeoff: tradeoffFor(id, line, tier),
    };
  });
  options.sort((a, b) => {
    if (a.monthlyCost !== b.monthlyCost) return a.monthlyCost - b.monthlyCost;
    if (TIER_RANK[a.tier] !== TIER_RANK[b.tier]) return TIER_RANK[b.tier] - TIER_RANK[a.tier];
    return getModel(b.model).pricing.inputPerM - getModel(a.model).pricing.inputPerM;
  });
  return options;
}

function tradeoffFor(model: ModelId, line: WorkloadLine, tier: Tier): string {
  const m = getModel(model);
  const listed = (
    line.model === model
      ? "This is your current model. "
      : ""
  );
  if (tier === "frontier") return `${listed}Highest quality bar; pays frontier rates ($${m.pricing.inputPerM}/$${m.pricing.outputPerM} per 1M).`;
  if (tier === "mid") return `${listed}Good enough for most ${TASK_TYPE_INFO[line.task].label.toLowerCase()} work at a fraction of frontier pricing.`;
  return `${listed}Cheapest option; only safe when the task tolerates more errors.`;
}

/** Cheapest model (by this line's cost) meeting a relaxed bar for routing. */
function cheapestRoutedTarget(line: WorkloadLine, effectiveModel: ModelId): ModelId | null {
  const effCost = costForLine(effectiveModel, line);
  const relaxed = MODEL_IDS.filter(
    (id) => id !== effectiveModel && qualifiesRelaxed(id, line.task, line.quality),
  );
  if (relaxed.length === 0) return null;
  // Prefer models that are strictly cheaper per request on this line, and
  // strongly prefer small-tier models (routing is about sending easy traffic
  // to a cheap model — not swapping one frontier model for another).
  const small = relaxed.filter((id) => tierFor(id, line.task) === "small" || getModel(id).positioning === "small");
  const pool = small.length > 0 ? small : relaxed;
  let best: ModelId | null = null;
  let bestCost = effCost; // must beat the effective model to be worth it
  for (const id of pool) {
    const c = costForLine(id, line);
    if (c < bestCost) {
      bestCost = c;
      best = id;
    }
  }
  return best;
}

// ─────────────────────────── line analysis ────────────────────────────

export function analyzeLine(line: WorkloadLine): LineAnalysis {
  const R = line.requestsPerMonth;
  const IN = line.avgInputTokens;
  const OUT = line.avgOutputTokens;

  const currentModel = line.model;
  const currentMonthlyCost = listCost(currentModel, R, IN, OUT);
  const belowQualityBar = !qualifies(currentModel, line.task, line.quality);

  // 0) Baseline
  const steps: LeverStep[] = [];
  let residual = currentMonthlyCost;

  // 1) Downgrade — swap to cheapest qualifying model if it is cheaper.
  const options = qualifyingOptions(line);
  const cheapest = options[0];
  const cheapestCost = cheapest ? cheapest.monthlyCost : currentMonthlyCost;
  const downgradeApplied = cheapest != null && cheapest.model !== currentModel && cheapestCost < currentMonthlyCost - 1e-9;
  const effectiveModel: ModelId = downgradeApplied ? cheapest.model : currentModel;
  const downgradeSaving = downgradeApplied ? currentMonthlyCost - cheapestCost : 0;
  residual -= downgradeSaving;
  const effTier = tierFor(effectiveModel, line.task);
  steps.push({
    lever: "downgrade",
    label: LEVER_LABELS.downgrade,
    after: residual,
    saving: downgradeSaving,
    note: downgradeApplied
      ? `Move this line to ${cheapest.name} (${tierLabel(effTier)} for ${TASK_TYPE_INFO[line.task].label.toLowerCase()}), the cheapest model that clears your "${line.quality}" bar.`
      : belowQualityBar
        ? `Your current model is below your stated quality bar; no cheaper qualifying model exists, so no downgrade is applied.`
        : `Already on the cheapest qualifying model for that bar — no downgrade available.`,
  });
  const alreadyOptimal = !downgradeApplied && !belowQualityBar;

  // 2) Routing — easy share goes to a cheaper relaxed-bar model.
  const taskInfo = TASK_TYPE_INFO[line.task];
  const routeShare = taskInfo.defaultRoutableShare;
  const routeTarget = cheapestRoutedTarget(line, effectiveModel);
  let routingSaving = 0;
  let routingNote: string;
  // After routing, the line is two segments with their own models.
  const segments: { share: number; model: ModelId; cacheSaving?: number }[] = [];
  if (routeTarget && routeShare > 0) {
    segments.push({ share: 1 - routeShare, model: effectiveModel });
    segments.push({ share: routeShare, model: routeTarget });
    const before = listCost(effectiveModel, R, IN, OUT);
    const after =
      listCost(effectiveModel, R * (1 - routeShare), IN, OUT) +
      listCost(routeTarget, R * routeShare, IN, OUT);
    routingSaving = Math.max(0, before - after);
    routingNote = `Route ~${Math.round(routeShare * 100)}% of requests to ${getModel(routeTarget).name}; ${taskInfo.routableWhy}`;
  } else {
    segments.push({ share: 1, model: effectiveModel });
    routingNote = `No cheaper model below the bar to route easy requests to — routing adds nothing here.`;
  }
  residual -= routingSaving;
  steps.push({
    lever: "routing",
    label: LEVER_LABELS.routing,
    after: residual,
    saving: routingSaving,
    note: routingNote,
  });

  // 3) Caching — on each segment's model, repeated-prefix input tokens.
  let cachingTotal = 0;
  const cacheNotes: string[] = [];
  for (const seg of segments) {
    const r = cachingSaving(seg.model, R * seg.share, IN, line.cacheableShare);
    seg.cacheSaving = r.saving;
    cachingTotal += r.saving;
    if (r.saving > 0) cacheNotes.push(`${getModel(seg.model).name}: ${r.note}`);
  }
  residual -= cachingTotal;
  steps.push({
    lever: "caching",
    label: LEVER_LABELS.caching,
    after: residual,
    saving: cachingTotal,
    note:
      cachingTotal > 0
        ? cacheNotes.join(" ")
        : line.cacheableShare <= 0
          ? "No repeated prefix declared, so caching saves nothing."
          : "No published cache-read rate for the model(s) in use.",
  });

  // 4) Batch — batchable share of requests at each segment's batch factor.
  let batchTotal = 0;
  const batchNotes: string[] = [];
  for (const seg of segments) {
    // Price each routed segment at its own model and subtract its own cache saving.
    const segResidual = listCost(seg.model, R * seg.share, IN, OUT) - (seg.cacheSaving ?? 0);
    const m = getModel(seg.model);
    const s = batchSaving(seg.model, segResidual, line.batchableShare);
    batchTotal += s;
    if (s > 0 && m.pricing.batchNote) batchNotes.push(`${m.name}: ${m.pricing.batchNote}`);
  }
  residual -= batchTotal;
  steps.push({
    lever: "batch",
    label: LEVER_LABELS.batch,
    after: residual,
    saving: batchTotal,
    note:
      batchTotal > 0
        ? `${Math.round(line.batchableShare * 100)}% of requests can wait — ${[...new Set(batchNotes)].join(" ")}`
        : line.batchableShare <= 0
          ? "No traffic declared as waitable, so batch pricing adds nothing."
          : "These models have no published batch/off-peak discount.",
  });

  const preCommittedCost = residual;

  // 5) Committed capacity — Meterline's flat 20% off list, last.
  const committedSaving = preCommittedCost * METERLINE_DISCOUNT;
  residual -= committedSaving;
  steps.push({
    lever: "committed",
    label: LEVER_LABELS.committed,
    after: residual,
    saving: committedSaving,
    note: "Meterline committed-use capacity: a flat 20% off list price on the optimised spend.",
  });

  const optimizedMonthlyCost = residual;
  const monthlySavings = currentMonthlyCost - optimizedMonthlyCost;

  const reason = buildReason(line, downgradeApplied, cheapest, routeTarget, cachingTotal, batchTotal, committedSaving);

  return {
    lineId: line.id,
    name: line.name,
    task: line.task,
    taskLabel: taskInfo.label,
    quality: line.quality,
    currentModel,
    currentModelName: getModel(currentModel).name,
    effectiveModel,
    effectiveModelName: getModel(effectiveModel).name,
    currentMonthlyCost,
    preCommittedCost,
    optimizedMonthlyCost,
    monthlySavings,
    annualSavings: monthlySavings * 12,
    steps,
    alreadyOptimal,
    belowQualityBar,
    downgrade: {
      applied: downgradeApplied,
      targetModel: effectiveModel,
      targetName: getModel(effectiveModel).name,
      targetTier: effTier,
      saving: downgradeSaving,
      reason: steps[0].note,
    },
    routing: {
      applied: routingSaving > 0,
      share: routingSaving > 0 ? routeShare : 0,
      targetModel: routingSaving > 0 ? routeTarget : null,
      targetName: routingSaving > 0 && routeTarget ? getModel(routeTarget).name : null,
      saving: routingSaving,
      note: routingNote,
    },
    caching: {
      saving: cachingTotal,
      note: steps[2].note,
    },
    batch: {
      saving: batchTotal,
      note: steps[3].note,
    },
    committed: {
      saving: committedSaving,
      note: steps[4].note,
    },
    topOptions: options.slice(0, 3),
    reason,
  };
}

function buildReason(
  line: WorkloadLine,
  downgradeApplied: boolean,
  cheapest: ModelOption | undefined,
  routeTarget: ModelId | null,
  caching: number,
  batch: number,
  committed: number,
): string {
  const MODEL_NAME = getModel(line.model).name;
  if (downgradeApplied && cheapest) {
    const extras: string[] = [];
    if (routeTarget) extras.push("route easy requests to a cheaper model");
    if (caching > 0) extras.push("cache the repeated prefix");
    if (batch > 0) extras.push("batch what can wait");
    const extraText = extras.length > 0 ? `, then ${extras.join(", ").replace(/, ([^,]*)$/, " and $1")}` : "";
    return `Switch from ${MODEL_NAME} to ${cheapest.name} — the cheapest model that clears your "${line.quality}" bar —${extraText}${committed > 0 ? ", and take Meterline's 20% committed discount" : ""}.`;
  }
  const levers: string[] = [];
  if (routeTarget) levers.push("route easy requests to a cheaper model");
  if (caching > 0) levers.push("cache the repeated prefix");
  if (batch > 0) levers.push("batch what can wait");
  if (levers.length === 0) {
    return `You're already on the cheapest qualifying model and using no extra levers — this line is lean.`;
  }
  const text = levers.join(", ").replace(/, ([^,]*)$/, " and $1");
  return `Model choice is already right for your "${line.quality}" bar, so keep ${MODEL_NAME} and just ${text}${committed > 0 ? ", plus Meterline's 20% committed discount" : ""}.`;
}

// ─────────────────────────── report analysis ──────────────────────────

export function analyzeWorkload(lines: WorkloadLine[]): Report {
  const analyses = lines.map(analyzeLine);
  const currentMonthlyCost = sum(analyses.map((a) => a.currentMonthlyCost));
  const optimizedMonthlyCost = sum(analyses.map((a) => a.optimizedMonthlyCost));
  const monthlySavings = currentMonthlyCost - optimizedMonthlyCost;

  const leverTotals: LeverTotal[] = (Object.keys(LEVER_LABELS) as LeverId[]).map((lever) => ({
    lever,
    label: LEVER_LABELS[lever],
    saving: sum(
      analyses.map((a) => a.steps.find((s) => s.lever === lever)?.saving ?? 0),
    ),
  }));

  const band: SavingsBand =
    monthlySavings >= 1000 ? "high" : monthlySavings < 50 ? "efficient" : "normal";

  const headline =
    band === "high"
      ? `You can cut ${formatUsd(monthlySavings)}/month — ${formatUsd(monthlySavings * 12)}/year`
      : band === "efficient"
        ? `Your setup is already lean — we found only ${formatUsd(monthlySavings)}/month`
        : `You can save ${formatUsd(monthlySavings)}/month — ${formatUsd(monthlySavings * 12)}/year`;

  const subhead =
    band === "high"
      ? `Meterline's committed capacity adds a flat 20% on top. At this spend, a 20-minute call is worth ${formatUsd(analyses.reduce((acc, a) => acc + a.committed.saving * 12, 0))}/year of committed-capacity savings alone.`
      : band === "efficient"
        ? `No invented savings: below $50/month there's little to win, so we'll just tell you when prices drop for your stack.`
        : `Small changes — model choice, caching and batch pricing — add up. Apply them in the order shown.`;

  return {
    lines: analyses,
    currentMonthlyCost,
    optimizedMonthlyCost,
    monthlySavings,
    annualSavings: monthlySavings * 12,
    savingsPercent: currentMonthlyCost > 0 ? (monthlySavings / currentMonthlyCost) * 100 : 0,
    leverTotals,
    band,
    headline,
    subhead,
    modelsUsed: [...new Set(lines.map((l) => l.model))],
  };
}

function sum(xs: number[]): number {
  return xs.reduce((a, b) => a + b, 0);
}

// ───────────────────────────── formatting ─────────────────────────────

export function formatUsd(value: number, opts?: { cents?: boolean }): string {
  const cents = opts?.cents ?? Math.abs(value) < 100;
  const abs = Math.abs(value);
  const formatted = abs.toLocaleString("en-US", {
    minimumFractionDigits: cents ? 2 : 0,
    maximumFractionDigits: cents ? 2 : 0,
  });
  return `${value < 0 ? "-" : ""}$${formatted}`;
}

export function formatUsdCompact(value: number): string {
  if (Math.abs(value) >= 1000) return `$${(value / 1000).toFixed(value >= 10000 ? 1 : 2)}k`;
  return `$${Math.round(value).toLocaleString("en-US")}`;
}

export function modelInfo(id: ModelId): ModelInfo {
  return getModel(id);
}

export function allModelEntries(): ModelInfo[] {
  return MODEL_IDS.map((id) => MODELS[id]);
}
