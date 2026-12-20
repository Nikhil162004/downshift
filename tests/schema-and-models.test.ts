import { describe, expect, it } from "vitest";
import { MODELS, MODEL_IDS, PROVIDER_IDS, PRICING_CHECKED_AT, modelsByProvider, type ModelInfo } from "@/lib/models";
import { MODEL_TIERS, TASK_TYPES, qualifies, tierFor } from "@/lib/tiers";
import { workloadSchema, emptyLine } from "@/lib/workload";

describe("model catalog — coverage requirements from the brief", () => {
  it("covers at least six providers", () => {
    expect(PROVIDER_IDS.length).toBeGreaterThanOrEqual(6);
  });

  it("each provider is searchable by id", () => {
    for (const p of PROVIDER_IDS) {
      expect(modelsByProvider(p).length).toBeGreaterThan(0);
    }
  });

  it("includes three Together model positions with sourced mid-tier pricing", () => {
    const tiers = new Set(modelsByProvider("together").map((m) => m.positioning));
    expect([...tiers].sort()).toEqual(["frontier", "mid", "small"]);
    expect(MODELS["muse-glimmer-30b"].pricing.inputPerM).toBe(0.35);
    expect(MODELS["muse-glimmer-30b"].pricing.outputPerM).toBe(1.5);
    expect(MODELS["muse-glimmer-30b"].contextK).toBe(131);
  });

  it("records the documented 1M context windows for Claude 5 and Mistral Large 4", () => {
    for (const id of ["claude-fable-5.2", "claude-opus-5.5", "claude-sonnet-5.5", "claude-haiku-5.5", "mistral-large-4"] as const) {
      expect(MODELS[id].contextK).toBe(1000);
    }
  });

  it("every model has positive input/output prices", () => {
    for (const id of MODEL_IDS) {
      const p = MODELS[id].pricing;
      expect(p.inputPerM).toBeGreaterThan(0);
      expect(p.outputPerM).toBeGreaterThan(0);
      expect(p.batchFactor).toBeGreaterThan(0);
      expect(p.batchFactor).toBeLessThanOrEqual(1);
    }
  });

  it("every cache-read price is a discount vs list input (never a premium)", () => {
    for (const id of MODEL_IDS) {
      const p: ModelInfo["pricing"] = MODELS[id].pricing;
      if (p.cachedInputPerM != null) {
        expect(p.cachedInputPerM).toBeLessThan(p.inputPerM);
      }
    }
  });

  it("every model has a source URL and a check date", () => {
    for (const id of MODEL_IDS) {
      const m = MODELS[id];
      expect(m.sourceUrl).toMatch(/^https:\/\//);
      expect(m.priceCheckedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
});

describe("tiers — every model is placed for every task", () => {
  it("MODEL_TIERS covers every model in the catalog", () => {
    for (const id of MODEL_IDS) {
      expect(MODEL_TIERS[id]).toBeDefined();
      expect(MODEL_TIERS[id].sourceUrl).toMatch(/^https:\/\//);
    }
  });

  it("tierFor returns a valid tier for every model × task", () => {
    for (const id of MODEL_IDS) {
      for (const task of TASK_TYPES) {
        expect(["frontier", "mid", "small"]).toContain(tierFor(id, task));
      }
    }
  });

  it("qualifies: must-frontier rejects small models for chat", () => {
    expect(qualifies("gpt-6-luna", "chat", "must-frontier")).toBe(false);
    expect(qualifies("gemini-4-carbon", "chat", "must-frontier")).toBe(true);
  });

  it("qualifies: cheapest accepts every tier", () => {
    expect(qualifies("gpt-6-luna", "chat", "cheapest")).toBe(true);
  });
});

describe("workload schema", () => {
  it("accepts an empty-line default", () => {
    expect(workloadSchema.safeParse({ lines: [emptyLine("l1")] }).success).toBe(true);
  });

  it("rejects an unknown model id", () => {
    const bad = { ...emptyLine("l1"), model: "not-a-model" };
    expect(workloadSchema.safeParse({ lines: [bad] }).success).toBe(false);
  });

  it("rejects shares above 1", () => {
    const bad = { ...emptyLine("l1"), cacheableShare: 1.5 };
    expect(workloadSchema.safeParse({ lines: [bad] }).success).toBe(false);
  });

  it("rejects zero lines", () => {
    expect(workloadSchema.safeParse({ lines: [] }).success).toBe(false);
  });
});

describe("pricing freshness", () => {
  it("all prices were checked on this submission's date", () => {
    for (const id of MODEL_IDS) {
      expect(MODELS[id].priceCheckedAt).toBe(PRICING_CHECKED_AT);
    }
  });
});
