import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { ArrowLeft, Headset, Info } from "lucide-react";
import { AccountMobileNav } from "@/components/account-mobile-nav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { AccountSidebar } from "@/components/account-sidebar";
import { getAccount } from "@/lib/account.functions";
import { supabase } from "@/integrations/supabase/client";
import { useServerFn } from "@tanstack/react-start";
import { getMyDeposits, submitDeposit } from "@/lib/deposit.functions";
import { methodsFor, validateDeposit, type DepositCurrency } from "@/lib/deposit-methods";

const depositsQuery = queryOptions({ queryKey: ["my-deposits"], queryFn: () => getMyDeposits() });

function Field({ id, label, value, onChange, type = "text" }: { id: string; label: string; value: string; onChange: (v: string) => void; type?: string }) {
  return <div className="space-y-1.5"><label htmlFor={id} className="block text-xs font-medium leading-4 text-muted-foreground">{label} <span className="text-destructive">*</span></label><Input id={id} required type={type} step={type === "number" ? "any" : undefined} min={type === "number" ? "0" : undefined} value={value} onChange={e => onChange(e.target.value)} className="h-11 text-sm shadow-none" /></div>;
}

const accountQuery = queryOptions({ queryKey: ["my-account"], queryFn: () => getAccount() });

export const Route = createFileRoute("/_authenticated/deposit")({
  loader: async ({ context }) => { await Promise.all([context.queryClient.ensureQueryData(accountQuery), context.queryClient.ensureQueryData(depositsQuery)]); },
  head: () => ({ meta: [
    { title: "Deposit Funds — VW Markets" },
    { name: "description", content: "Prepare your VW Markets deposit amount and payment currency." },
    { property: "og:title", content: "Deposit Funds — VW Markets" },
    { property: "og:description", content: "Select your VW Markets account and prepare a deposit." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Deposit,
});

function Deposit() {
  const { data: { profile } } = useSuspenseQuery(accountQuery);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState<DepositCurrency>("USD");
  const [method, setMethod] = useState("");
  const [paid, setPaid] = useState("");
  const [payerName, setPayerName] = useState("");
  const [payerAccount, setPayerAccount] = useState("");
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const { data: deposits } = useSuspenseQuery(depositsQuery);
  const submitFn = useServerFn(submitDeposit);
  async function submit(event: FormEvent) {
    event.preventDefault();
    const input = { currency, method, amountUsd: Number(amount), amountPaid: Number(paid), payerName, payerAccount, reference };
    const error = validateDeposit(input);
    if (error) { setNotice(error); return; }
    setBusy(true);
    try {
      await submitFn({ data: input });
      setAmount(""); setPaid(""); setReference(""); setMethod("");
      await queryClient.invalidateQueries({ queryKey: ["my-deposits"] });
      setNotice("Deposit order submitted. It will be reviewed shortly.");
    } catch (e) { setNotice(e instanceof Error ? e.message : "Unable to submit your deposit."); }
    finally { setBusy(false); }
  }
  const [notice, setNotice] = useState("");
  const name = [profile.first_name, profile.middle_name, profile.last_name].filter(Boolean).join(" ");
  const accounts = () => { void navigate({ to: "/dashboard" }); };
  async function logout() {
    const { error } = await supabase.auth.signOut();
    if (error) { setNotice("Unable to sign out. Please try again."); return; }
    await queryClient.cancelQueries();
    queryClient.clear();
    await navigate({ to: "/", replace: true });
  }
  return <div className="account-layout min-h-screen bg-background pb-20 md:pb-8">
    <AccountSidebar userName={name || String(profile.email)} onLogout={logout} onAccounts={accounts} onSelect={label => { if (label !== "Deposit") setNotice(`${label} services are not connected yet.`); }} />
    <div className="account-content md:ml-[216px] xl:ml-[280px] 2xl:ml-[320px]">
      <header className="px-5 pt-4 md:px-8 md:pt-7 xl:px-12">
        <div className="flex h-10 items-center gap-2"><Button variant="ghost" size="icon" className="-ml-2 size-9 text-muted-foreground" aria-label="Back to My Accounts" onClick={accounts}><ArrowLeft className="size-4" /></Button><h1 className="flex-1 text-xl font-semibold md:text-2xl">Funds</h1><Button variant="ghost" size="icon" className="size-9 text-muted-foreground" aria-label="Support" onClick={() => setNotice("Support services are not connected yet.")}><Headset className="size-5" /></Button></div>
        <nav aria-label="Funds sections" className="mt-2 grid grid-cols-4 border-b border-border md:mt-4 md:flex md:gap-8">
          {["Deposit", "Withdraw", "Transfer", "History"].map(tab => <Button key={tab} variant="ghost" aria-current={tab === "Deposit" ? "page" : undefined} className={`h-10 rounded-none border-b-2 px-0 text-sm font-normal hover:bg-transparent ${tab === "Deposit" ? "border-primary text-foreground" : "border-transparent text-muted-foreground"}`} onClick={() => { if (tab !== "Deposit") setNotice(`${tab} services are not connected yet.`); }}>{tab}</Button>)}
        </nav>
      </header>
      <main className="px-5 md:px-8 xl:px-12">
        <div className="grid max-w-5xl gap-4 pt-4 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.2fr)] md:gap-8 md:pt-10 xl:gap-12">
          <section className="space-y-2 md:space-y-6 md:pt-1" aria-label="Deposit steps">
            {[
              { title: "Select account", description: "Choose the account to receive your deposit." },
              { title: "Enter deposit amount", description: "Use USD, or USC for a Cent Account." },
              { title: "Choose payment currency", description: "Your payable amount depends on the exchange rate." },
            ].map((step, index) => <div key={step.title} className="flex items-start gap-3"><span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-secondary-foreground">{index + 1}</span><div className="min-w-0"><h2 className="text-sm font-semibold leading-6">{step.title}</h2><p className="text-xs leading-5 text-muted-foreground md:text-sm">{step.description}</p></div></div>)}
          </section>
          <form className="space-y-3 border-t border-border pt-4 md:border-l md:border-t-0 md:pl-8 md:pt-0 xl:pl-12" onSubmit={submit}>
            <div className="space-y-1.5"><label htmlFor="deposit-account" className="block text-xs font-medium leading-4 text-muted-foreground">Account <span className="text-destructive">*</span></label>
              <Select value="account"><SelectTrigger id="deposit-account" className="h-11 text-sm shadow-none"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="account">My Account / {Number(profile.balance).toFixed(2)} USD</SelectItem></SelectContent></Select>
            </div>
            <div className="space-y-1.5"><label htmlFor="deposit-amount" className="block text-xs font-medium leading-4 text-muted-foreground">Amount <span className="text-destructive">*</span></label><div className="relative"><Input id="deposit-amount" required type="number" min="0.01" step="0.01" inputMode="decimal" placeholder="0.00" value={amount} onChange={event => setAmount(event.target.value)} className="h-11 pr-16 text-base tabular-nums shadow-none md:text-base" /><span className="pointer-events-none absolute right-3 top-3 text-xs text-muted-foreground">USD</span></div></div>
            <div className="space-y-1.5"><label className="block text-xs font-medium leading-4 text-muted-foreground">Payment currency <span className="text-destructive">*</span></label><Select value={currency} onValueChange={value => { setCurrency(value as DepositCurrency); setMethod(""); }}><SelectTrigger aria-label="Payment currency" className="h-11 text-sm shadow-none"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="USD">USD — Crypto</SelectItem><SelectItem value="MMK">MMK — Myanmar bank</SelectItem></SelectContent></Select></div>
            <div className="space-y-1.5"><label className="block text-xs font-medium leading-4 text-muted-foreground">{currency === "USD" ? "Crypto network" : "Bank / wallet"} <span className="text-destructive">*</span></label><Select value={method} onValueChange={setMethod}><SelectTrigger aria-label={currency === "USD" ? "Crypto network" : "Bank or wallet"} className="h-11 text-sm shadow-none"><SelectValue placeholder="Select" /></SelectTrigger><SelectContent>{methodsFor(currency).map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent></Select></div>
            <Field id="amount-paid" label={`Amount paid (${currency === "USD" ? (method || "crypto") : "MMK"})`} value={paid} onChange={setPaid} type="number" />
            <Field id="payer-name" label="Sender name" value={payerName} onChange={setPayerName} />
            <Field id="payer-account" label={currency === "USD" ? "Sending wallet address" : "Sender account / phone number"} value={payerAccount} onChange={setPayerAccount} />
            <Field id="reference" label={currency === "USD" ? "Transaction hash (TXID)" : "Transaction ID"} value={reference} onChange={setReference} />
            <p className="flex items-start gap-2 text-xs leading-4 text-muted-foreground"><Info className="size-4 shrink-0" />Your balance is updated only after our team approves the order.</p>
            <Button type="submit" disabled={busy} className="h-11 w-full text-sm font-semibold">{busy ? "Submitting…" : "Submit deposit order"}</Button>
          </form>
        </div>
        <section className="max-w-5xl py-8" aria-label="My deposit orders"><h2 className="mb-3 text-sm font-semibold">My deposit orders</h2>{deposits.length === 0 ? <p className="text-xs text-muted-foreground">No deposit orders yet.</p> : <ul className="divide-y divide-border rounded-md border border-border">{deposits.map(d => <li key={d.id} className="flex items-center justify-between gap-3 p-3 text-xs"><div><p className="font-medium">{Number(d.amount_usd).toFixed(2)} USD · {d.method}</p><p className="text-muted-foreground">{new Date(d.created_at).toLocaleString()}{d.admin_note ? ` · ${d.admin_note}` : ""}</p></div><span className={`rounded-full px-2 py-0.5 font-medium ${d.status === "approved" ? "bg-primary/10 text-primary" : d.status === "rejected" ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground"}`}>{d.status}</span></li>)}</ul>}</section>
      </main>
    </div>
    <AccountMobileNav />
    <Dialog open={!!notice} onOpenChange={open => { if (!open) setNotice(""); }}><DialogContent className="max-w-sm"><DialogHeader><DialogTitle>VW Markets</DialogTitle><DialogDescription>{notice}</DialogDescription></DialogHeader></DialogContent></Dialog>
  </div>;
}