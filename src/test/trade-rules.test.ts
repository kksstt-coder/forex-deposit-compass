import { describe, expect, it } from "vitest";
import { tradeReturn, validateTrade, defaultTradeOutcome, validateTraderMode } from "@/lib/trade-rules";

const base = { symbol: "XAUUSD", side: "long" as const, amount: 100, duration: 60, requestId: "00000000-0000-4000-8000-000000000001" };
describe("trade stake rules", () => {
  it("every new trade defaults to loss", () => {
    expect(defaultTradeOutcome).toBe("loss");
  });
  it("accepts only Always Win and Always Lose for a trader", () => {
    expect(validateTraderMode({ userId: base.requestId, mode: "always_win" })).toBeNull();
    expect(validateTraderMode({ userId: base.requestId, mode: "always_lose" })).toBeNull();
    expect(validateTraderMode({ userId: "invalid", mode: "always_win" })).toBe("Invalid trader.");
    // The server must reject unsupported modes from untyped callers.
    expect(validateTraderMode({ userId: base.requestId, mode: "win" as "always_win" })).toBe("Invalid trader mode.");
  });
  it.each([[60, 15, 115], [120, 20, 120], [180, 25, 125], [300, 30, 130]])("%i seconds returns %i percent", (duration, profit, payout) => {
    expect(tradeReturn(100, duration, true)).toEqual({ profit, payout });
  });
  it("losing trades lose the entire stake", () => {
    expect(tradeReturn(100, 60, false)).toEqual({ profit: -100, payout: 0 });
  });
  it("Long and Short accept the same durations and amounts", () => {
    expect(validateTrade(base)).toBeNull();
    expect(validateTrade({ ...base, side: "short" })).toBeNull();
  });
  it("rejects unsupported duration and nonpositive stakes", () => {
    expect(validateTrade({ ...base, duration: 90 })).not.toBeNull();
    expect(validateTrade({ ...base, amount: 0 })).not.toBeNull();
    expect(validateTrade({ ...base, amount: 1.001 })).not.toBeNull();
  });
  it("scales profit to the stake", () => {
    expect(tradeReturn(200, 120, true)).toEqual({ profit: 40, payout: 240 });
  });
});