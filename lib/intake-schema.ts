import { z } from "zod";
import { MODEL_IDS } from "./models";
import { TASK_TYPES } from "./tiers";
import type { ModelId } from "./models";

/**
 * Schema the LLM's structured output must satisfy. Validated in code (zod)
 * BEFORE any cost math runs — the model never touches numbers after this.
 * A failure here triggers the manual-form fallback; it never throws at the UI.
 */

const modelIdSchema = z.enum(MODEL_IDS as [ModelId, ...ModelId[]]);

/** The fields the wizard reports back as "inferred" when the user didn't state them. */
export const INFERRABLE_FIELDS = [
  "model",
  "requestsPerMonth",
  "avgInputTokens",
  "avgOutputTokens",
  "task",
  "quality",
  "cacheableShare",
  "batchableShare",
] as const;

export type InferrableField = (typeof INFERRABLE_FIELDS)[number];

export const extractedLineSchema = z.object({
  name: z.string().min(1).max(80),
  model: modelIdSchema,
  requestsPerMonth: z.number().int().min(1).max(500_000_000),
  avgInputTokens: z.number().int().min(1).max(2_000_000),
  avgOutputTokens: z.number().int().min(1).max(2_000_000),
  task: z.enum(TASK_TYPES),
  quality: z.enum(["must-frontier", "good-enough", "cheapest"]),
  cacheableShare: z.number().min(0).max(1),
  batchableShare: z.number().min(0).max(1),
  inferredFields: z.array(z.enum(INFERRABLE_FIELDS)).max(8).default([]),
});

export const intakeResponseSchema = z.object({
  lines: z.array(extractedLineSchema).min(1).max(6),
  questions: z.array(z.string().max(200)).max(3).default([]),
});

export type ExtractedLine = z.infer<typeof extractedLineSchema>;
export type IntakeResponse = z.infer<typeof intakeResponseSchema>;

/** JSON Schema handed to the LLM (structured output). Mirrors intakeResponseSchema. */
export const INTAKE_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["lines"],
  properties: {
    lines: {
      type: "array",
      minItems: 1,
      maxItems: 6,
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "name",
          "model",
          "requestsPerMonth",
          "avgInputTokens",
          "avgOutputTokens",
          "task",
          "quality",
          "cacheableShare",
          "batchableShare",
          "inferredFields",
        ],
        properties: {
          name: { type: "string" },
          model: { type: "string", enum: [...MODEL_IDS] },
          requestsPerMonth: { type: "integer" },
          avgInputTokens: { type: "integer" },
          avgOutputTokens: { type: "integer" },
          task: { type: "string", enum: [...TASK_TYPES] },
          quality: { type: "string", enum: ["must-frontier", "good-enough", "cheapest"] },
          cacheableShare: { type: "number" },
          batchableShare: { type: "number" },
          inferredFields: { type: "array", items: { type: "string", enum: [...INFERRABLE_FIELDS] } },
        },
      },
    },
    questions: { type: "array", items: { type: "string" } },
  },
} as const;
