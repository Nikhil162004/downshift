import type { WorkloadLine } from "./workload";

/** Public sample report at /r/demo — the exact fixture from the brief's example. */
export const DEMO_LINES: WorkloadLine[] = [
  {
    id: "demo-support-bot",
    name: "Support bot",
    model: "gpt-6.3-astra",
    requestsPerMonth: 40_000,
    avgInputTokens: 2_500,
    avgOutputTokens: 300,
    task: "chat",
    quality: "good-enough",
    cacheableShare: 0.7,
    batchableShare: 0,
  },
  {
    id: "demo-ticket-tagger",
    name: "Nightly ticket tagging",
    model: "gpt-6.1-terra",
    requestsPerMonth: 200_000,
    avgInputTokens: 600,
    avgOutputTokens: 50,
    task: "classification",
    quality: "cheapest",
    cacheableShare: 0,
    batchableShare: 1,
  },
];
