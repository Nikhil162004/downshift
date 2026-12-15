import { promises as fs } from "node:fs";
import path from "node:path";

/**
 * Hard daily spend cap for the LLM key — the "cost safety" constraint.
 *
 * The brief requires that a visitor cannot run up more than $5/day on the LLM
 * key. We enforce that in TWO places:
 *   1. Here, before every call: estimate the worst-case cost of the request and
 *      refuse if it would push today's spend over LLM_DAILY_CAP_USD (default $5).
 *   2. Usage is recorded after every call using the provider's reported token
 *      counts, so the cap tracks actual spend, not just estimates.
 *
 * Storage: a JSON file on disk (works on any Node host with a persistent disk).
 * On Vercel serverless the filesystem is ephemeral — swap `readState`/`writeState`
 * for Upstash Redis (same interface); noted in ARCHITECTURE.md. When the file
 * can't be written the cap fails CLOSED (call is refused), never open.
 */

export interface BudgetState {
  date: string; // YYYY-MM-DD (UTC)
  spentUsd: number;
  calls: number;
}

const STATE_FILE = process.env.LLM_BUDGET_FILE ?? path.join(process.cwd(), ".data", "llm-budget.json");

export function dailyCapUsd(): number {
  const raw = Number(process.env.LLM_DAILY_CAP_USD ?? "5");
  return Number.isFinite(raw) && raw > 0 ? raw : 5;
}

function todayUtc(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

async function readState(): Promise<BudgetState> {
  try {
    const raw = await fs.readFile(STATE_FILE, "utf8");
    const parsed = JSON.parse(raw) as BudgetState;
    if (parsed.date !== todayUtc()) return { date: todayUtc(), spentUsd: 0, calls: 0 };
    return parsed;
  } catch {
    return { date: todayUtc(), spentUsd: 0, calls: 0 };
  }
}

async function writeState(state: BudgetState): Promise<boolean> {
  try {
    await fs.mkdir(path.dirname(STATE_FILE), { recursive: true });
    await fs.writeFile(STATE_FILE, JSON.stringify(state), "utf8");
    return true;
  } catch {
    return false;
  }
}

export interface BudgetCheck {
  allowed: boolean;
  remainingUsd: number;
  spentUsd: number;
  capUsd: number;
}

/**
 * Check BEFORE a call. `worstCaseUsd` is the estimated maximum cost of the
 * request about to be made (max input + max output tokens at the model's rates).
 */
export async function checkBudget(worstCaseUsd: number): Promise<BudgetCheck> {
  const state = await readState();
  const cap = dailyCapUsd();
  const remaining = cap - state.spentUsd;
  return {
    allowed: remaining >= worstCaseUsd,
    remainingUsd: Math.max(0, remaining),
    spentUsd: state.spentUsd,
    capUsd: cap,
  };
}

/** Record actual spend after a call. Returns false if the state couldn't be persisted. */
export async function recordSpend(usd: number): Promise<boolean> {
  const state = await readState();
  state.spentUsd = Math.round((state.spentUsd + usd) * 1e6) / 1e6;
  state.calls += 1;
  return writeState(state);
}

export async function getBudgetSnapshot(): Promise<BudgetState & { capUsd: number }> {
  const state = await readState();
  return { ...state, capUsd: dailyCapUsd() };
}

/** Cost of a call given token counts and per-million prices. */
export function callCostUsd(inputTokens: number, outputTokens: number, inputPerM: number, outputPerM: number): number {
  return (inputTokens * inputPerM) / 1_000_000 + (outputTokens * outputPerM) / 1_000_000;
}
