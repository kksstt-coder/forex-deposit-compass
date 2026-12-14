import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { validateTrade, validateTraderMode, type TradeInput, type TraderModeInput } from "@/lib/trade-rules";

export const placeTrade = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: TradeInput) => {
    const error = validateTrade(input);
    if (error) throw new Error(error);
    return input;
  })
  .handler(async ({ data, context }) => {
    const { data: id, error } = await context.supabase.rpc("place_trade", { _symbol: data.symbol, _side: data.side, _amount: data.amount, _duration: data.duration, _request_id: data.requestId });
    if (error) {
      console.error("Trade placement failed", error.code);
      throw new Error(error.message.includes("Insufficient balance") ? "Insufficient available balance." : "Unable to place this trade. Please try again.");
    }
    return { id };
  });

export const getMyTrades = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { error: settlementError } = await context.supabase.rpc("settle_my_trades");
    if (settlementError) throw new Error("Unable to update trade results.");
    const { data, error } = await context.supabase.from("trade_orders")
      .select("id,symbol,side,amount,duration,profit_rate,status,payout,created_at,expires_at,settled_at")
      .eq("user_id", context.userId).order("created_at", { ascending: false }).limit(100);
    if (error) throw new Error("Unable to load your trades.");
    return data;
  });

export const getAdminTrades = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: admin, error: roleError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (roleError || admin !== true) throw new Error("Forbidden");
    const { data, error } = await context.supabase.rpc("get_admin_trades");
    if (error) throw new Error("Unable to load trades.");
    return data;
  });

export const setTradeOutcome = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; outcome: "win" | "loss" }) => {
    if (!/^[0-9a-f-]{36}$/i.test(input.id) || (input.outcome !== "win" && input.outcome !== "loss")) throw new Error("Invalid outcome.");
    return input;
  })
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("set_trade_outcome", { _id: data.id, _outcome: data.outcome });
    if (error) throw new Error(error.message.includes("Insufficient balance") ? "The user has insufficient available funds to reverse this payout." : "Unable to set the trade result.");
    return { ok: true };
  });

export const getAdminTraders = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { search: string; offset: number }) => {
    if (typeof input.search !== "string" || !Number.isInteger(input.offset) || input.offset < 0) throw new Error("Invalid search.");
    return { search: input.search.slice(0, 100), offset: input.offset };
  })
  .handler(async ({ data, context }) => {
    const { data: admin, error: roleError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (roleError || admin !== true) throw new Error("Forbidden");
    const { data: traders, error } = await context.supabase.rpc("get_admin_traders", { _search: data.search, _offset: data.offset });
    if (error) throw new Error("Unable to load traders.");
    return traders;
  });

export const setTraderMode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: TraderModeInput) => {
    const error = validateTraderMode(input);
    if (error) throw new Error(error);
    return input;
  })
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("set_trader_trade_mode", { _user_id: data.userId, _mode: data.mode });
    if (error) throw new Error("Unable to update this trader's mode.");
    return { ok: true };
  });