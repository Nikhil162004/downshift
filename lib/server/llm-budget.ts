/** Shared, conservative spend reservations. No provider call is made without one. */
export function dailyCapUsd(): number {
  const value = Number(process.env.LLM_DAILY_CAP_USD ?? 5);
  return Number.isFinite(value) && value > 0 ? Math.min(value, 5) : 0;
}

export function callCostUsd(inputTokens: number, outputTokens: number, inputPerM: number, outputPerM: number): number {
  return (inputTokens * inputPerM + outputTokens * outputPerM) / 1_000_000;
}

/**
 * Conservatively reserve a whole call; never refund on timeout or errors, because
 * a provider may still charge. The cap is global, hence also bounds any one visitor.
 * Price configuration must include every charge and token limits must be honoured
 * by the upstream provider. Use the provider's own billing cap as a second guard.
 */
export async function reserveBudget(worstCaseUsd: number): Promise<boolean> {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const cap = dailyCapUsd();
  if (!url || !key || !Number.isFinite(worstCaseUsd) || worstCaseUsd <= 0 || cap <= 0) return false;
  try {
    const res = await fetch(`${url}/rest/v1/rpc/reserve_llm_budget`, {
      method: "POST",
      headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ p_amount: worstCaseUsd, p_cap: cap }),
      signal: AbortSignal.timeout(5000),
    });
    return res.ok && (await res.json()) === true;
  } catch {
    return false;
  }
}
