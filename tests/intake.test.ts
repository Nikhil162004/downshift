import { describe, expect, it } from "vitest";
import {
  extractJsonObject,
  normalizeIntake,
  parseIntakeResponse,
} from "@/lib/intake";

const VALID_LINE = {
  name: "Support bot",
  model: "gpt-6.3-astra",
  requestsPerMonth: 40000,
  avgInputTokens: 2500,
  avgOutputTokens: 300,
  task: "chat",
  quality: "good-enough",
  cacheableShare: 0.7,
  batchableShare: 0,
  inferredFields: ["avgInputTokens", "avgOutputTokens"],
};

describe("extractJsonObject", () => {
  it("parses clean JSON", () => {
    expect(extractJsonObject('{"a": 1}')).toEqual({ a: 1 });
  });

  it("strips markdown code fences the model might add anyway", () => {
    const raw = 'Here you go:\n```json\n{"lines": []}\n```\nHope that helps!';
    expect(extractJsonObject(raw)).toEqual({ lines: [] });
  });

  it("pulls the JSON object out of surrounding prose", () => {
    const raw = 'Sure! {"lines":[{"name":"x"}]} — let me know if you need changes.';
    expect(extractJsonObject(raw)).toEqual({ lines: [{ name: "x" }] });
  });

  it("returns null for non-JSON text", () => {
    expect(extractJsonObject("I cannot help with that.")).toBeNull();
    expect(extractJsonObject("{not json}")).toBeNull();
    expect(extractJsonObject("")).toBeNull();
  });
});

describe("parseIntakeResponse — schema validation of LLM output", () => {
  it("accepts a valid response", () => {
    const raw = JSON.stringify({ lines: [VALID_LINE], questions: [] });
    const r = parseIntakeResponse(raw);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data.lines).toHaveLength(1);
      expect(r.data.lines[0].model).toBe("gpt-6.3-astra");
    }
  });

  it("rejects a model id that is not in the catalog", () => {
    const raw = JSON.stringify({ lines: [{ ...VALID_LINE, model: "gpt-4o-mini" }] });
    const r = parseIntakeResponse(raw);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/schema/i);
  });

  it("rejects a task type outside the enum", () => {
    const raw = JSON.stringify({ lines: [{ ...VALID_LINE, task: "translation" }] });
    const r = parseIntakeResponse(raw);
    expect(r.ok).toBe(false);
  });

  it("rejects an empty lines array (nothing to analyze)", () => {
    const r = parseIntakeResponse(JSON.stringify({ lines: [] }));
    expect(r.ok).toBe(false);
  });

  it("rejects a response with a missing required field", () => {
    const { requestsPerMonth: _omitted, ...rest } = VALID_LINE;
    void _omitted;
    const r = parseIntakeResponse(JSON.stringify({ lines: [rest] }));
    expect(r.ok).toBe(false);
  });

  it("rejects negative or non-integer request counts", () => {
    expect(parseIntakeResponse(JSON.stringify({ lines: [{ ...VALID_LINE, requestsPerMonth: -5 }] })).ok).toBe(false);
    expect(parseIntakeResponse(JSON.stringify({ lines: [{ ...VALID_LINE, requestsPerMonth: 12.5 }] })).ok).toBe(false);
  });

  it("rejects non-JSON output cleanly (no throw)", () => {
    const r = parseIntakeResponse("Sorry, I didn't understand that.");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/JSON/i);
  });
});

describe("normalizeIntake — common LLM slips", () => {
  it("coerces '40,000'-style strings to numbers", () => {
    const n = normalizeIntake({ lines: [{ ...VALID_LINE, requestsPerMonth: "40,000" }] }) as {
      lines: { requestsPerMonth: number }[];
    };
    expect(n.lines[0].requestsPerMonth).toBe(40000);
  });

  it("converts percentage shares (0–100) into 0–1 fractions", () => {
    const n = normalizeIntake({ lines: [{ ...VALID_LINE, cacheableShare: 70 }] }) as {
      lines: { cacheableShare: number }[];
    };
    expect(n.lines[0].cacheableShare).toBeCloseTo(0.7, 6);
  });

  it("leaves valid fractions untouched", () => {
    const n = normalizeIntake({ lines: [{ ...VALID_LINE, cacheableShare: 0.7 }] }) as {
      lines: { cacheableShare: number }[];
    };
    expect(n.lines[0].cacheableShare).toBeCloseTo(0.7, 6);
  });
});
