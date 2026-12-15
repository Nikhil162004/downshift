import type { WorkloadLine } from "@/lib/workload";

/** Support bot: frontier chat model, high volume, long cacheable prefix. */
export const SUPPORT_BOT: WorkloadLine = {
  id: "support-bot",
  name: "Support bot",
  model: "gpt-6.3-astra",
  requestsPerMonth: 40_000,
  avgInputTokens: 2_500,
  avgOutputTokens: 300,
  task: "chat",
  quality: "good-enough",
  cacheableShare: 0.7,
  batchableShare: 0,
};

/** Nightly ticket tagging job: mid model, fully batchable, no cache reuse. */
export const TICKET_TAGGER: WorkloadLine = {
  id: "ticket-tagger",
  name: "Nightly ticket tagger",
  model: "gpt-6.1-terra",
  requestsPerMonth: 200_000,
  avgInputTokens: 600,
  avgOutputTokens: 50,
  task: "classification",
  quality: "cheapest",
  cacheableShare: 0,
  batchableShare: 1,
};

/** RAG analyst on Claude Sonnet 5.5 with a long shared context. */
export const ANALYST_LINE: WorkloadLine = {
  id: "analyst",
  name: "Docs analyst",
  model: "claude-sonnet-5.5",
  requestsPerMonth: 120_000,
  avgInputTokens: 6_000,
  avgOutputTokens: 500,
  task: "rag",
  quality: "good-enough",
  cacheableShare: 0.6,
  batchableShare: 0.1,
};

/** Already efficient: simplest small model, no prefix, no waitable traffic. */
export const EFFICIENT_LINE: WorkloadLine = {
  id: "efficient",
  name: "Lead enrichment",
  model: "ministral-3-3b",
  requestsPerMonth: 20_000,
  avgInputTokens: 400,
  avgOutputTokens: 100,
  task: "classification",
  quality: "cheapest",
  cacheableShare: 0,
  batchableShare: 0,
};
