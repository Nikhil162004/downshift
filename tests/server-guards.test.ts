import { afterEach, describe, expect, it, vi } from "vitest";
import { dailyCapUsd, reserveBudget } from "@/lib/server/llm-budget";
import { checkRateLimit, FixedWindowLimiter } from "@/lib/server/rate-limit";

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
