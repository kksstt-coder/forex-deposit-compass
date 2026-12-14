import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getMyTrades } from "@/lib/trade.functions";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { TradeStatusDialog } from "@/components/trade-status-dialog";

export function TradeHistory() {
  const list = useServerFn(getMyTrades);
  const queryClient = useQueryClient();
  const [now, setNow] = useState(0);
  const [selectedTrade, setSelectedTrade] = useState<string | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const { data, isPending, error } = useQuery({ queryKey: ["my-trades"], queryFn: () => list(), refetchInterval: 3000 });
  const settlementKey = data?.map(t => `${t.id}:${t.status}`).join(",");
  useEffect(() => { if (settlementKey) void queryClient.invalidateQueries({ queryKey: ["my-account"] }); }, [settlementKey, queryClient]);
  return <section className="border-t border-border px-4 py-5">
    <h2 className="mb-3 text-base font-semibold">My trades</h2>
    {isPending && <p role="status" className="text-sm text-muted-foreground">Loading trades…</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error.message}</p>}
    {data?.length === 0 && <p className="text-sm text-muted-foreground">No trades yet.</p>}
    <div className="divide-y divide-border">{data?.map(t => {
      const remaining = Math.max(0, Math.ceil((new Date(t.expires_at).getTime() - now) / 1000));
      const profit = Number(t.payout) - Number(t.amount);
      return <article key={t.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 py-3 text-sm">
        <div className="min-w-0"><p className="font-semibold">{t.symbol} <span className={cn("capitalize", t.side === "long" ? "text-market-up" : "text-market-down")}>{t.side}</span></p><p className="mt-1 text-xs text-muted-foreground">{Number(t.amount).toFixed(2)} USD · {t.duration}s · {t.profit_rate}%</p><p className="mt-1 text-xs text-muted-foreground">{new Date(t.created_at).toLocaleString()}</p></div>
        <div className="text-right"><p className={cn("font-semibold", t.status === "won" ? "text-market-up" : t.status === "lost" ? "text-market-down" : "text-muted-foreground")}>{t.status === "pending" ? (remaining > 0 ? `${remaining}s remaining` : "Awaiting result") : t.status === "won" ? "Won" : "Lost"}</p>{t.status !== "pending" && <><p className="mt-1 font-mono tabular-nums">{profit > 0 ? "+" : ""}{profit.toFixed(2)} USD</p><p className="mt-1 text-xs text-muted-foreground">Returned: {Number(t.payout).toFixed(2)} USD</p></>}<Button variant="ghost" size="sm" className="mt-1" onClick={() => setSelectedTrade(t.id)}>View trade</Button></div>
      </article>;
    })}</div>
    <TradeStatusDialog tradeId={selectedTrade} entryPrice={null} latestPrice={null} digits={3} onClose={() => setSelectedTrade(null)} />
  </section>;
}