import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getAdminDeposits, reviewDeposit } from "@/lib/deposit.functions";

export function DepositAdmin() {
  const queryClient = useQueryClient();
  const list = useServerFn(getAdminDeposits);
  const review = useServerFn(reviewDeposit);
  const [filter, setFilter] = useState("pending");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const { data, isLoading, error } = useQuery({ queryKey: ["admin-deposits"], queryFn: () => list() });
  const mutation = useMutation({
    mutationFn: (v: { id: string; approve: boolean }) => review({ data: { ...v, note: notes[v.id] ?? "" } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-deposits"] }),
  });
  if (isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (error) return <p className="text-sm text-destructive">{error.message}</p>;
  const rows = (data ?? []).filter(d => filter === "all" || d.status === filter);
  return <div className="space-y-4">
    <div className="flex gap-2">{["pending", "approved", "rejected", "all"].map(f => <Button key={f} size="sm" variant={filter === f ? "default" : "outline"} onClick={() => setFilter(f)} className="capitalize">{f}</Button>)}</div>
    {mutation.error && <p className="text-sm text-destructive">{mutation.error.message}</p>}
    {rows.length === 0 ? <p className="text-sm text-muted-foreground">No orders.</p> : <div className="grid gap-3 xl:grid-cols-2">{rows.map(d => {
      const p = d.profiles as { email: string | null; first_name: string | null; last_name: string | null } | null;
      return <article key={d.id} className="space-y-2 rounded-lg border border-border bg-background p-4 text-sm">
        <div className="flex items-start justify-between gap-2"><div><p className="font-semibold">{Number(d.amount_usd).toFixed(2)} USD</p><p className="text-xs text-muted-foreground">{[p?.first_name, p?.last_name].filter(Boolean).join(" ")} · {p?.email}</p></div><span className="rounded-full bg-muted px-2 py-0.5 text-xs capitalize">{d.status}</span></div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
          <dt className="text-muted-foreground">Currency</dt><dd>{d.currency}</dd>
          <dt className="text-muted-foreground">{d.currency === "USD" ? "Network" : "Bank"}</dt><dd>{d.method}</dd>
          <dt className="text-muted-foreground">Amount paid</dt><dd>{Number(d.amount_paid).toLocaleString()} {d.currency === "USD" ? d.method : "MMK"}</dd>
          <dt className="text-muted-foreground">Sender</dt><dd className="break-all">{d.payer_name}</dd>
          <dt className="text-muted-foreground">{d.currency === "USD" ? "Wallet" : "Account"}</dt><dd className="break-all">{d.payer_account}</dd>
          <dt className="text-muted-foreground">{d.currency === "USD" ? "TXID" : "Transaction ID"}</dt><dd className="break-all">{d.reference}</dd>
          <dt className="text-muted-foreground">Submitted</dt><dd>{new Date(d.created_at).toLocaleString()}</dd>
          {d.admin_note && <><dt className="text-muted-foreground">Note</dt><dd>{d.admin_note}</dd></>}
        </dl>
        {d.status === "pending" && <div className="space-y-2 pt-1"><Input placeholder="Note (optional)" value={notes[d.id] ?? ""} onChange={e => setNotes(n => ({ ...n, [d.id]: e.target.value }))} className="h-9 text-xs" /><div className="flex gap-2"><Button size="sm" className="flex-1" disabled={mutation.isPending} onClick={() => mutation.mutate({ id: d.id, approve: true })}>Approve</Button><Button size="sm" variant="destructive" className="flex-1" disabled={mutation.isPending} onClick={() => { if (confirm("Reject this deposit?")) mutation.mutate({ id: d.id, approve: false }); }}>Reject</Button></div></div>}
      </article>;
    })}</div>}
  </div>;
}
