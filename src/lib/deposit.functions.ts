import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { validateDeposit, type DepositInput } from "@/lib/deposit-methods";

export const submitDeposit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: DepositInput) => { const error = validateDeposit(input); if (error) throw new Error(error); return input; })
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("deposit_orders").insert({
      user_id: context.userId, currency: data.currency, method: data.method, amount_usd: data.amountUsd, amount_paid: data.amountPaid,
      payer_name: data.payerName.trim(), payer_account: data.payerAccount.trim(), reference: data.reference.trim(),
    });
    if (error) { console.error(error); throw new Error("Unable to submit your deposit. Please try again."); }
    return { ok: true };
  });

export const getMyDeposits = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("deposit_orders").select("id, currency, method, amount_usd, amount_paid, status, admin_note, created_at").eq("user_id", context.userId).order("created_at", { ascending: false }).limit(50);
    if (error) throw new Error("Unable to load your deposits.");
    return data;
  });

export const getAdminDeposits = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Forbidden");
    const { data, error } = await context.supabase.from("deposit_orders").select("*, profiles(email, first_name, last_name)").order("created_at", { ascending: false }).limit(200);
    if (error) { console.error(error); throw new Error("Unable to load deposits."); }
    return data;
  });

export const reviewDeposit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; approve: boolean; note?: string }) => input)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("review_deposit", { _id: data.id, _approve: data.approve, ...(data.note?.trim() ? { _note: data.note.trim().slice(0, 500) } : {}) });
    if (error) { console.error(error); throw new Error(error.message.includes("already") ? "This order was already reviewed." : "Unable to update this order."); }
    return { ok: true };
  });
