import { afterEach, describe, expect, it, vi } from "vitest";
import { dailyCapUsd, reserveBudget } from "@/lib/server/llm-budget";
import { checkRateLimit, FixedWindowLimiter } from "@/lib/server/rate-limit";
import { runIntakeCompletion } from "@/lib/server/llm";

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
describe("production guards", () => {
  it("never accepts a configured daily cap over five dollars", () => {
    vi.stubEnv("LLM_DAILY_CAP_USD", "50");
    expect(dailyCapUsd()).toBe(5);
  });
  it("does not allow an LLM call without a shared reservation store", async () => {
    vi.stubEnv("SUPABASE_URL", ""); vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    expect(await reserveBudget(0.01)).toBe(false);
  });
  it("fails closed when the budget RPC fails or returns false", async () => {
    vi.stubEnv("SUPABASE_URL", "https://example.test"); vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("false", {status: 200})));
    expect(await reserveBudget(0.01)).toBe(false);
  });
  it("does not call the LLM provider when the reservation database is offline", async () => {
    vi.stubEnv("SUPABASE_URL", "https://database.example.test");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test");
    vi.stubEnv("LLM_API_KEY", "test");
    vi.stubEnv("LLM_BASE_URL", "https://provider.example.test");
    vi.stubEnv("LLM_INPUT_USD_PER_M", "1");
    vi.stubEnv("LLM_OUTPUT_USD_PER_M", "1");
    const fetchMock = vi.fn().mockRejectedValue(new Error("database offline"));
    vi.stubGlobal("fetch", fetchMock);
    const result = await runIntakeCompletion("A support bot handles ten thousand requests per month.");
    expect(result.ok).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain("database.example.test");
  });
  it("accepts only a successful positive reservation", async () => {
    vi.stubEnv("SUPABASE_URL", "https://example.test"); vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("true", {status: 200})));
    expect(await reserveBudget(0.01)).toBe(true);
    expect(await reserveBudget(-1)).toBe(false);
  });
  it("denies requests when shared rate limiter is unavailable", async () => {
    vi.stubEnv("SUPABASE_URL", "https://example.test"); vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    expect((await checkRateLimit("intake", "127.0.0.1", 10, new FixedWindowLimiter(10, 3600000))).allowed).toBe(false);
  });
});
