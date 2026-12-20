import type { ModelId } from "./models";

/**
 * Quality tiers per task type.
 *
 * Backbone source: LMArena Text Arena snapshot dated 2026-11-22
 * (overall + coding leaderboards, ~9.2M votes). Full rationale, per-model
 * links and judgment calls are written up in MODEL_TIERS.md.
 *
 * Rule of thumb (documented in MODEL_TIERS.md):
 *   - base tier = capability on the hardest version of the task (chat / code /
 *     agentic / RAG).
 *   - classification-extraction and summarization are one tier easier, so every
 *     model is promoted one step for those tasks (S->M, M->F, F->F).
 */

export const TASK_TYPES = [
  "chat",
  "classification",
  "summarization",
  "code",
  "rag",
  "agentic",
] as const;

export type TaskType = (typeof TASK_TYPES)[number];

export interface TaskTypeInfo {
  id: TaskType;
  label: string;
  /** Share of requests we assume are "easy" enough to route to a cheaper model. */
  defaultRoutableShare: number;
  routableWhy: string;
}

export const TASK_TYPE_INFO: Record<TaskType, TaskTypeInfo> = {
  chat: {
    id: "chat",
    label: "Chat assistant",
    defaultRoutableShare: 0.3,
    routableWhy:
      "About a third of chat turns are greetings, small talk or short lookups that don't need frontier reasoning.",
  },
  classification: {
    id: "classification",
    label: "Classification / extraction",
    defaultRoutableShare: 0.6,
    routableWhy:
      "Classification and extraction are narrow-output tasks; ~60% of traffic is typically routine cases a cheap model handles identically.",
  },
  summarization: {
    id: "summarization",
    label: "Summarisation",
    defaultRoutableShare: 0.4,
    routableWhy:
      "Short, structured summaries can go to a cheaper model; long or high-stakes documents should stay on the primary model (~40% routable).",
  },
  code: {
    id: "code",
    label: "Code generation",
    defaultRoutableShare: 0.2,
    routableWhy:
      "Most code requests benefit from the strongest model; we assume only ~20% (snippets, docs, boilerplate) is safely routable.",
  },
  rag: {
    id: "rag",
    label: "RAG / Q&A",
    defaultRoutableShare: 0.3,
    routableWhy:
      "Simple fact lookup questions (~30%) can go to a cheap model; multi-hop or synthesis questions should stay on the primary model.",
  },
  agentic: {
    id: "agentic",
    label: "Agentic / multi-step",
    defaultRoutableShare: 0.1,
    routableWhy:
      "Multi-step agents compound errors, so only ~10% of steps (tool-argument formatting, routing decisions) are safe to route down.",
  },
};

export type Tier = "frontier" | "mid" | "small";

export const TIER_RANK: Record<Tier, number> = { small: 0, mid: 1, frontier: 2 };

export interface ModelTierInfo {
  /** Tier on the hard tasks: chat, code, agentic, rag. */
  base: Tier;
  /** One-line justification shown next to recommendations. */
  why: string;
  /** Public evidence for the placement. */
  sourceUrl: string;
}

export const MODEL_TIERS: Record<ModelId, ModelTierInfo> = {
  "gpt-6.3-astra": {
    base: "frontier",
    why: "OpenAI's flagship; GPT-6-class models sit in the arena top-15 for coding (GPT-6 Astra 1548) at a $10/$50-class price cut to $8/$40.",
    sourceUrl: "https://arena.ai/leaderboard/chat/text/coding",
  },
  "gpt-6.2-sol": {
    base: "frontier",
    why: "One notch below Astra; GPT-6.1 Sol scores 1544 on arena coding (#12), ~1.5% below the top model.",
    sourceUrl: "https://arena.ai/leaderboard/chat/text/coding",
  },
  "gpt-6.1-terra": {
    base: "mid",
    why: "OpenAI's value tier; GPT-6.1 Terra 1541 on arena coding, a hair behind Sol but 4x cheaper than Astra.",
    sourceUrl: "https://arena.ai/leaderboard/chat/text/coding",
  },
  "gpt-6-luna": {
    base: "small",
    why: "OpenAI's smallest/cheapest model, positioned for high-volume simple work ($0.10/$0.50).",
    sourceUrl: "https://developers.openai.com/api/docs/pricing",
  },
  "claude-fable-5.2": {
    base: "frontier",
    why: "Anthropic's top reasoning model; Fable 5 scores 1551 on arena coding (#4) and Fable 5.2 sits top-10 overall (1502).",
    sourceUrl: "https://arena.ai/leaderboard/chat/text",
  },
  "claude-opus-5.5": {
    base: "frontier",
    why: "Arena #5 overall (1507) and #9 coding (1547); Anthropic's long-running agentic workhorse.",
    sourceUrl: "https://arena.ai/leaderboard/chat/text",
  },
  "claude-sonnet-5.5": {
    base: "frontier",
    why: "Anthropic positions Sonnet as 'best combination of speed and intelligence'; near-frontier quality at mid-tier price — judgment call, no isolated arena row.",
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
  },
  "claude-haiku-5.5": {
    base: "small",
    why: "Anthropic positions Haiku for 'high-volume, latency-sensitive tasks such as classification, extraction, and routing'.",
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
  },
  "gemini-4-carbon": {
    base: "frontier",
    why: "Arena #1 overall (1527) and #1 coding (1567) on the 2026-11-22 snapshot.",
    sourceUrl: "https://arena.ai/leaderboard/chat/text",
  },
  "gemini-4-neon": {
    base: "frontier",
    why: "Arena #3 overall (1512) and #2 coding (1558).",
    sourceUrl: "https://arena.ai/leaderboard/chat/text",
  },
  "gemini-3.8-flash": {
    base: "mid",
    why: "Arena #11 overall (1498) — 29 points below #1, so it clears everyday tasks but not the frontier bar for hard ones.",
    sourceUrl: "https://arena.ai/leaderboard/chat/text",
  },
  "gemini-3.5-flash-lite": {
    base: "small",
    why: "Google: 'cost-efficient model, optimized for high-volume agentic tasks, translation, and simple data processing'.",
    sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
  },
  "mistral-large-4": {
    base: "mid",
    why: "Mistral's flagship, but no Mistral model appears in the arena top-15 (text or coding) — mid-tier vs. the frontier at $0.70/$2.10. Judgment call.",
    sourceUrl: "https://arena.ai/leaderboard/chat/text",
  },
  "mistral-small-4": {
    base: "small",
    why: "Mistral recommends Small for cost-sensitive projects; $0.15/$0.60.",
    sourceUrl: "https://mistral.ai/pricing",
  },
  "ministral-3-3b": {
    base: "small",
    why: "3B edge model at $0.10/$0.10; suitable only for the simplest tasks.",
    sourceUrl: "https://docs.mistral.ai/inference/pricing",
  },
  "deepseek-v4-pro": {
    base: "mid",
    why: "Arena overall 1458 (#7 text) — 69 below #1, but strong value at $1.32/$3.96.",
    sourceUrl: "https://arena.ai/leaderboard/chat/text",
  },
  "deepseek-flash": {
    base: "small",
    why: "Arena overall 1436 (DeepSeek-V4-Flash) — the cheapest credible generalist at $0.30/$1.20 list peak.",
    sourceUrl: "https://arena.ai/leaderboard/chat/text",
  },
  "muse-spark-open": {
    base: "mid",
    why: "Open-weight flagship on Together; arena lists Muse Spark 1.2/1.3 at 1493-1498 (top-15) — near-frontier for chat, mid vs. top frontier. Judgment call.",
    sourceUrl: "https://arena.ai/leaderboard/chat/text",
  },
  "muse-glimmer-30b": {
    base: "mid",
    why: "Together describes a 30B agentic model; mid quality is a provisional judgment, not a guarantee of task equivalence.",
    sourceUrl: "https://www.together.ai/models/muse-glimmer",
  },
  "inkling-2-small": {
    base: "small",
    why: "Together's small hosted model at $0.30/$1.00; no arena top-100 placement — placed by price/positioning. Judgment call.",
    sourceUrl: "https://www.together.ai/pricing",
  },
  "qwen3.8-flash": {
    base: "small",
    why: "Flash-class open-weight model at $0.15/$0.47; no arena top-100 placement — placed by price/positioning. Judgment call.",
    sourceUrl: "https://www.together.ai/pricing",
  },
};

export type QualityRequirement = "must-frontier" | "good-enough" | "cheapest";

export const QUALITY_REQUIREMENTS: {
  id: QualityRequirement;
  label: string;
  help: string;
}[] = [
  {
    id: "must-frontier",
    label: "Must stay frontier",
    help: "Only frontier-tier models qualify for this line.",
  },
  {
    id: "good-enough",
    label: "Good enough is fine",
    help: "Frontier or mid-tier models qualify.",
  },
  {
    id: "cheapest",
    label: "Cheapest that works",
    help: "Any tier qualifies; we pick the cheapest model that can do the task.",
  },
];

/** Tasks that are one tier easier than chat/code/agentic/rag. */
const EASY_TASKS: ReadonlySet<TaskType> = new Set(["classification", "summarization"]);

/** Tier of `model` for `task`. Easy tasks get a one-step promotion. */
export function tierFor(model: ModelId, task: TaskType): Tier {
  const base = MODEL_TIERS[model].base;
  if (!EASY_TASKS.has(task)) return base;
  if (base === "small") return "mid";
  return "frontier"; // mid -> frontier, frontier -> frontier
}

/** Minimum tier a model must have to be recommended under a requirement. */
export function minTier(requirement: QualityRequirement): Tier {
  switch (requirement) {
    case "must-frontier":
      return "frontier";
    case "good-enough":
      return "mid";
    case "cheapest":
      return "small";
  }
}

/** Relaxed bar (one notch down) used for the routing lever's easy share. */
export function minTierRelaxed(requirement: QualityRequirement): Tier {
  switch (requirement) {
    case "must-frontier":
      return "mid";
    case "good-enough":
      return "small";
    case "cheapest":
      return "small";
  }
}

export function qualifies(model: ModelId, task: TaskType, requirement: QualityRequirement): boolean {
  return TIER_RANK[tierFor(model, task)] >= TIER_RANK[minTier(requirement)];
}

export function qualifiesRelaxed(
  model: ModelId,
  task: TaskType,
  requirement: QualityRequirement,
): boolean {
  return TIER_RANK[tierFor(model, task)] >= TIER_RANK[minTierRelaxed(requirement)];
}

export function tierLabel(tier: Tier): string {
  return tier === "frontier" ? "Frontier" : tier === "mid" ? "Mid-tier" : "Small / cheap";
}
