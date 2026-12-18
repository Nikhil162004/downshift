import { describe, expect, it } from "vitest";
import {
  METERLINE_DISCOUNT,
  analyzeLine,
  analyzeWorkload,
  batchSaving,
  cachingSaving,
  listCost,
  qualifyingOptions,
} from "@/lib/engine";
import { ANALYST_LINE, EFFICIENT_LINE, SUPPORT_BOT, TICKET_TAGGER } from "./fixtures";

describe("listCost — baseline arithmetic", () => {
  it("prices input + output tokens at published per-million rates", () => {
    // GPT-6.3 Astra: $8 in / $40 out per 1M.
    // 100k requests × (1,000 in × $8 + 500 out × $40) / 1M = 100k × (0.008 + 0.02) = $2,800
    expect(listCost("gpt-6.3-astra", 100_000, 1_000, 500)).toBeCloseTo(2800, 6);
  });

  it("uses model-specific prices (Anthropic Fable 5.2: $8 in / $40 out)", () => {
    expect(listCost("claude-fable-5.2", 1_000_000, 1_000, 1_000)).toBeCloseTo(48_000, 6);
  });
});

describe("cachingSaving — per-provider cache mechanics", () => {
  it("OpenAI caching accounts for 30-minute cache writes and reads", () => {
    // 1M requests × 2,000 prefix tokens = 2B prefix tokens.
    // Baseline $16,000; 90% reads cost $720, 10% writes cost $2,000.
    const r = cachingSaving("gpt-6.3-astra", 1_000_000, 2_000, 1);
    expect(r.saving).toBeCloseTo(13280, 6);
  });

  it("applies long-context rates to OpenAI cache writes and reads", () => {
    // One request-equivalent write and nine reads at >272k tokens.
    const saving = cachingSaving("gpt-6.3-astra", 10, 300_000, 1).saving;
    expect(saving).toBeCloseTo(10 * 300_000 * 16 / 1_000_000 - (300_000 * 20 + 9 * 300_000 * 0.8) / 1_000_000, 8);
  });

  it("explicit caching charges writes: Anthropic 1.25x write makes the saving larger still when reuse is high", () => {
    // Fable 5.2: read $0.20, write $10.00 per 1M; 1 write per 10 requests.
    // prefix per request = 1,000 tokens. Without cache: 1M × ... compute directly:
    const requests = 1_000_000;
    const input = 1_000;
    // baseline prefix cost = 1M req × 1,000 tok × $8/1M = $8,000
    const r = cachingSaving("claude-fable-5.2", requests, input, 1);
    const writes = requests / 10;
    const writeTokens = writes * input;
    const readTokens = requests * input - writeTokens;
    const expected = 8000 - (readTokens * 0.2) / 1e6 - (writeTokens * 10) / 1e6;
    expect(r.saving).toBeCloseTo(expected, 4);
    expect(r.saving).toBeLessThan(8000);
  });

  it("returns 0 when the model has no published cache-read rate (Mistral Small 4)", () => {
    expect(cachingSaving("mistral-small-4", 1_000_000, 2_000, 0.8).saving).toBe(0);
  });

  it("respects known minimum cacheable prefix lengths", () => {
    expect(cachingSaving("gpt-6.3-astra", 100, 1023, 1).saving).toBe(0);
    expect(cachingSaving("gpt-6.3-astra", 100, 1024, 1).saving).toBeGreaterThan(0);
    expect(cachingSaving("claude-fable-5.2", 100, 511, 1).saving).toBe(0);
    expect(cachingSaving("claude-fable-5.2", 100, 512, 1).saving).toBeGreaterThan(0);
    expect(cachingSaving("gemini-4-carbon", 100, 4095, 1).saving).toBe(0);
    expect(cachingSaving("gemini-4-carbon", 100, 4096, 1).saving).toBeGreaterThan(0);
    expect(cachingSaving("gemini-3.8-flash", 100, 8000, 0.5).saving).toBe(0);
    expect(cachingSaving("mistral-large-4", 100, 63, 1).saving).toBe(0);
    expect(cachingSaving("mistral-large-4", 100, 64, 1).saving).toBeGreaterThan(0);
  });

  it("returns 0 for a zero prefix share", () => {
    expect(cachingSaving("gpt-6.3-astra", 1_000_000, 2_000, 0).saving).toBe(0);
  });
});

describe("batchSaving — batch factor honoring", () => {
  it("applies 50% off for OpenAI/Fable batchable requests", () => {
    expect(batchSaving("gpt-6.3-astra", 1000, 0.5)).toBeCloseTo(250, 6);
  });

  it("applies nothing when the provider has no published batch discount (Together)", () => {
    expect(batchSaving("muse-spark-open", 1000, 1)).toBe(0);
  });
});

describe("qualifyingOptions — quality bar filtering", () => {
  it("must-frontier only offers frontier-tier models for the task", () => {
    const line = { ...SUPPORT_BOT, task: "code" as const, quality: "must-frontier" as const };
    const opts = qualifyingOptions(line);
    expect(opts.length).toBeGreaterThan(0);
    for (const o of opts) expect(o.tier).toBe("frontier");
  });

  it("cheapest accepts small models", () => {
    const line = { ...SUPPORT_BOT, task: "chat" as const, quality: "cheapest" as const };
    const opts = qualifyingOptions(line);
    expect(opts.some((o) => o.tier === "small")).toBe(true);
    // sorted by monthly cost ascending
    for (let i = 1; i < opts.length; i++) {
      expect(opts[i].monthlyCost).toBeGreaterThanOrEqual(opts[i - 1].monthlyCost);
    }
  });

  it("classification promotes models one tier (small-only model qualifies as mid)", () => {
    const line = { ...SUPPORT_BOT, task: "classification" as const, quality: "good-enough" as const };
    const opts = qualifyingOptions(line);
    // gpt-6-luna is 'small' in positioning but promoted to mid for classification
    expect(opts.find((o) => o.model === "gpt-6-luna")?.tier).toBe("mid");
  });
});

describe("analyzeLine — leverage waterfall", () => {
  it("no double counting: sum of per-lever savings equals current − optimized", () => {
    for (const line of [SUPPORT_BOT, TICKET_TAGGER, ANALYST_LINE, EFFICIENT_LINE]) {
      const a = analyzeLine(line);
      const leverSum = a.steps.reduce((acc, s) => acc + s.saving, 0);
      expect(a.currentMonthlyCost - a.optimizedMonthlyCost).toBeCloseTo(leverSum, 6);
      // steps.saving == previous residual − this step residual
      let prev = a.currentMonthlyCost;
      for (const s of a.steps) {
        expect(s.saving).toBeCloseTo(prev - s.after, 6);
        prev = s.after;
      }
      expect(a.optimizedMonthlyCost).toBeCloseTo(prev, 6);
    }
  });

  it("caching is not priced on the replaced model: when downgrade applies, cache rate used is the new model's", () => {
    const a = analyzeLine(SUPPORT_BOT);
    expect(a.downgrade.applied).toBe(true);
    // The caching note must mention the effective model's name, not the old one.
    expect(a.caching.note).toContain(a.effectiveModelName);
    // Independent recomputation on the effective model:
    const manual = cachingSaving(
      a.effectiveModel,
      SUPPORT_BOT.requestsPerMonth * (1 - a.routing.share),
      SUPPORT_BOT.avgInputTokens,
      SUPPORT_BOT.cacheableShare,
    ).saving;
    expect(a.caching.saving).toBeGreaterThanOrEqual(manual - 1e-6);
  });

  it("routing to a small model is only offered when a cheaper relaxed-bar model exists", () => {
    const a = analyzeLine(SUPPORT_BOT);
    expect(a.routing.applied).toBe(true);
    expect(a.routing.share).toBeGreaterThan(0);
    expect(a.routing.share).toBeLessThan(1);
    // Codify the per-task default share (chat → 30%)
    expect(a.routing.share).toBeCloseTo(0.3, 6);
  });

  it("committed capacity is exactly 20% off the pre-committed residual", () => {
    const a = analyzeLine(SUPPORT_BOT);
    expect(a.committed.saving).toBeCloseTo(a.preCommittedCost * METERLINE_DISCOUNT, 6);
  });

  it("an already-optimal line yields zero downgrade and is flagged alreadyOptimal", () => {
    const a = analyzeLine(EFFICIENT_LINE);
    expect(a.downgrade.applied).toBe(false);
    expect(a.alreadyOptimal).toBe(true);
    expect(a.downgrade.saving).toBe(0);
  });

  it("flags a current model that does not meet the stated quality bar", () => {
    const underpowered = { ...SUPPORT_BOT, model: "gpt-6-luna" as const, quality: "must-frontier" as const, task: "code" as const };
    const a = analyzeLine(underpowered);
    expect(a.belowQualityBar).toBe(true);
    // no "downgrade" to something cheaper is safe; engine refuses
    expect(a.downgrade.saving).toBe(0);
  });
});

describe("analyzeWorkload — report level", () => {
  it("aggregates lines, bands, and lever totals add up to monthly savings", () => {
    const report = analyzeWorkload([SUPPORT_BOT, TICKET_TAGGER]);
    expect(report.currentMonthlyCost).toBeCloseTo(
      report.lines.reduce((a, l) => a + l.currentMonthlyCost, 0),
      6,
    );
    const leverSum = report.leverTotals.reduce((a, l) => a + l.saving, 0);
    expect(report.monthlySavings).toBeCloseTo(leverSum, 6);
    expect(report.annualSavings).toBeCloseTo(report.monthlySavings * 12, 6);
    expect(report.band).toBe("high"); // savings > $1000/mo for this fixture
  });

  it("an already-efficient single line lands in the efficient band with honest copy", () => {
    const report = analyzeWorkload([EFFICIENT_LINE]);
    expect(report.band).toBe("efficient");
    expect(report.headline.toLowerCase()).toContain("lean");
    expect(report.monthlySavings).toBeLessThan(50);
  });
});

describe("long context pricing", () => {
  it("applies OpenAI's long tier only above 272k input tokens", () => {
    expect(listCost("gpt-6.3-astra", 1, 272_000, 100)).toBeCloseTo((272_000 * 8 + 100 * 40) / 1_000_000);
    expect(listCost("gpt-6.3-astra", 1, 272_001, 100)).toBeCloseTo((272_001 * 16 + 100 * 60) / 1_000_000);
  });
  it("applies Haiku's 5x tier only above 100k input tokens", () => {
    expect(listCost("claude-haiku-5.5", 1, 100_000, 100)).toBeCloseTo((100_000 * 0.1 + 100 * 0.5) / 1_000_000);
    expect(listCost("claude-haiku-5.5", 1, 100_001, 100)).toBeCloseTo((100_001 * 0.5 + 100 * 2.5) / 1_000_000);
    expect(cachingSaving("claude-haiku-5.5", 100, 100_001, 1).saving).toBeGreaterThan(cachingSaving("claude-haiku-5.5", 100, 100_000, 1).saving * 4.9);
  });
});

describe("batch saving after model routing", () => {
  it("prices each routed segment independently after caching", () => {
    const line = { ...SUPPORT_BOT, batchableShare: 0.75, cacheableShare: 0.6 };
    const result = analyzeLine(line);
    expect(result.routing.applied).toBe(true);
    const target = result.routing.targetModel!;
    const shares = [{model: result.effectiveModel, share: 1 - result.routing.share}, {model: target, share: result.routing.share}];
    const expected = shares.reduce((total, seg) => {
      const requests = line.requestsPerMonth * seg.share;
      const before = listCost(seg.model, requests, line.avgInputTokens, line.avgOutputTokens);
      const afterCache = before - cachingSaving(seg.model, requests, line.avgInputTokens, line.cacheableShare).saving;
      return total + batchSaving(seg.model, afterCache, line.batchableShare);
    }, 0);
    expect(result.batch.saving).toBeCloseTo(expected, 8);
  });
});
