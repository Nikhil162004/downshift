import { z } from "zod";
import { MODEL_IDS, type ModelId } from "./models";
import { TASK_TYPES } from "./tiers";

/**
 * Workload schema — the single source of truth for what a user can describe.
 * Used by: the manual form, the plain-English intake (LLM output is validated
 * against this), the persistent draft in the browser, and the report.
 */

export const QUALITY_REQUIREMENTS = ["must-frontier", "good-enough", "cheapest"] as const;
export type QualityRequirementId = (typeof QUALITY_REQUIREMENTS)[number];

const modelIdSchema = z.enum(MODEL_IDS as [ModelId, ...ModelId[]]);
const taskTypeSchema = z.enum(TASK_TYPES);
const qualitySchema = z.enum(QUALITY_REQUIREMENTS);

export const workloadLineSchema = z.object({
  /** Stable id used as React key and for diffing extracted vs edited lines. */
  id: z.string().min(1).max(64),
  /** Human label, e.g. "Support bot". */
  name: z.string().min(1).max(80),
  model: modelIdSchema,
  requestsPerMonth: z.number().int().min(1).max(500_000_000),
  avgInputTokens: z.number().int().min(1).max(2_000_000),
  avgOutputTokens: z.number().int().min(1).max(2_000_000),
  task: taskTypeSchema,
  quality: qualitySchema,
  /** 0..1 — share of input tokens that are a repeated prefix (cacheable). */
  cacheableShare: z.number().min(0).max(1),
  /** 0..1 — share of requests that can wait up to 24 hours (batchable). */
  batchableShare: z.number().min(0).max(1),
});

export type WorkloadLine = z.infer<typeof workloadLineSchema>;

export const workloadSchema = z.object({
  lines: z.array(workloadLineSchema).min(1).max(12),
});

export type Workload = z.infer<typeof workloadSchema>;

export function emptyLine(id: string): WorkloadLine {
  return {
    id,
    name: "New workload",
    model: "gpt-6.3-astra",
    requestsPerMonth: 50_000,
    avgInputTokens: 1_500,
    avgOutputTokens: 400,
    task: "chat",
    quality: "good-enough",
    cacheableShare: 0,
    batchableShare: 0,
  };
}

/** Example workloads shown as chips on the intake form. */
export const EXAMPLE_DESCRIPTIONS: { label: string; text: string }[] = [
  {
    label: "Support bot + ticket tagging",
    text:
      "We run a support bot on GPT-6.3 Astra, about 40k chats a month. Each conversation sends a long system prompt of roughly 2,000 tokens plus 500 tokens of user text, and replies average 300 tokens. It's a chat assistant and the quality has to stay good — good enough is fine, actually. We also have a nightly job on GPT-6.1 Terra that tags 200,000 support tickets. Each ticket is about 600 tokens in and 50 tokens out. That one can wait up to 24 hours. About 70% of the bot's input is the same system prompt every time.",
  },
  {
    label: "RAG assistant on Claude",
    text:
      "Our docs Q&A assistant runs on Claude Sonnet 5.5. 120,000 questions per month, about 6,000 input tokens each (most of it is retrieved context, roughly 60% is the same shared prefix) and 500 output tokens. Task type is RAG / Q&A. Quality: good enough is fine. Maybe 10% of questions are simple lookups we could batch overnight.",
  },
  {
    label: "Code review bot on Gemini",
    text:
      "Code review bot on Gemini 4 Carbon. 15k reviews a month, 9,000 tokens input (the diff plus repo conventions, maybe 40% repeated prefix) and 700 tokens output. It's code generation — must stay frontier. No batching, developers wait for it.",
  },
];
