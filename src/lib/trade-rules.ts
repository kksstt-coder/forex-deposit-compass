import { marketQuotes } from "@/lib/market-quotes";

export const tradeTimes = [{ s: 60, ror: 15 }, { s: 120, ror: 20 }, { s: 180, ror: 25 }, { s: 300, ror: 30 }] as const;
export type TradeSide = "long" | "short";
export type TraderModeInput = { userId: string; mode: "always_win" | "always_lose" };
export function validateTraderMode(input: TraderModeInput) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.userId)) return "Invalid trader.";
  if (input.mode !== "always_win" && input.mode !== "always_lose") return "Invalid trader mode.";
  return null;
}
export const defaultTradeOutcome = "loss" as const;
export type TradeInput = { symbol: string; side: TradeSide; duration: number; amount: number; requestId: string };
export function tradeReturn(amount: number, duration: number, won: boolean) {
  const rate = tradeTimes.find(t => t.s === duration);
  if (!rate) throw new Error("Invalid duration.");
  const stake = Math.round(amount * 100);
  const profit = won ? Math.round(stake * rate.ror / 100) : -stake;
  return { profit: profit / 100, payout: won ? (stake + profit) / 100 : 0 };
}
export function validateTrade(input: TradeInput) {
  if (!marketQuotes.some(q => q.symbol === input.symbol)) return "Invalid instrument.";
  if (input.side !== "long" && input.side !== "short") return "Invalid trade side.";
  if (!tradeTimes.some(t => t.s === input.duration)) return "Invalid duration.";
  if (!Number.isFinite(input.amount) || input.amount < 1 || input.amount > 999999999999.99 || Math.abs(input.amount * 100 - Math.round(input.amount * 100)) > 0.0001) return "Enter at least 1.00 USD, with up to two decimal places.";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.requestId)) return "Invalid request.";
  return null;
}