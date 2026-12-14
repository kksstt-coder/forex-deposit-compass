import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getAdminTraders, setTraderMode } from "@/lib/trade.functions";
import { cn } from "@/lib/utils";

export function TradeAdmin() {
  const queryClient = useQueryClient();
  const list = useServerFn(getAdminTraders);
  const save = useServerFn(setTraderMode);
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);
  const { data, isPending, error } = useQuery({ queryKey: ["admin-traders", search, offset], queryFn: () => list({ data: { search, offset } }), refetchInterval: 3000 });
  const mutation = useMutation({
    mutationFn: (input: { userId: string; mode: "always_win" | "always_lose" }) => save({ data: input }),
    onSuccess: async () => { await Promise.all([queryClient.invalidateQueries({ queryKey: ["admin-traders"] }), queryClient.invalidateQueries({ queryKey: ["my-trades"] }), queryClient.invalidateQueries({ queryKey: ["my-account"] })]); },
  });
  return <div className="space-y-4">
    <p className="text-sm text-muted-foreground">Set one mode per trader. New traders default to Always Lose. Changes apply to active and future orders, not completed results.</p>
    <Input aria-label="Search traders" placeholder="Search name or email" value={search} onChange={e => { setSearch(e.target.value); setOffset(0); }} />
    {isPending && <p role="status" className="text-sm text-muted-foreground">Loading traders…</p>}
    {(error || mutation.error) && <p role="alert" className="text-sm text-destructive">{(error ?? mutation.error)?.message}</p>}
    {data?.length === 0 && <p className="text-sm text-muted-foreground">No traders.</p>}
    <div className="grid gap-3 xl:grid-cols-2">{data?.map(t => <article key={t.user_id} className="rounded-lg border border-border bg-background p-4 text-sm">
      <p className="font-semibold">{[t.first_name, t.last_name].filter(Boolean).join(" ") || "Trader"}</p>
      <p className="mt-1 break-all text-xs text-muted-foreground">{t.email}</p>
      <p className={cn("mt-3 font-semibold", t.mode === "always_win" ? "text-market-up" : "text-market-down")}>{t.mode === "always_win" ? "Always Win" : "Always Lose"}</p>
      <p className="mt-1 text-xs text-muted-foreground">{t.pending_orders} active · {t.total_orders} total orders</p>
      <div className="mt-4 flex gap-2">{(["always_win", "always_lose"] as const).map(mode => <Button key={mode} size="sm" variant={mode === "always_win" ? "default" : "destructive"} className="flex-1" aria-pressed={t.mode === mode} disabled={mutation.isPending || t.mode === mode} onClick={() => mutation.mutate({ userId: t.user_id, mode })}>{mode === "always_win" ? "Always Win" : "Always Lose"}</Button>)}</div>
    </article>)}</div>
    <div className="flex justify-between"><Button variant="outline" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - 50))}>Previous</Button><Button variant="outline" disabled={offset + 50 >= Number(data?.[0]?.total_count ?? 0)} onClick={() => setOffset(offset + 50)}>Next</Button></div>
  </div>;
}
