import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";
import { getMyTrades } from "@/lib/trade.functions";
import { marketQuotes } from "@/lib/market-quotes";
import { cn } from "@/lib/utils";

export function TradeStatusDialog({ tradeId, entryPrice, latestPrice, digits, onClose }: {
  tradeId: string | null; entryPrice: number | null; latestPrice: number | null; digits: number; onClose: () => void;
}) {
  const list = useServerFn(getMyTrades);
  const queryClient = useQueryClient();
  const [now, setNow] = useState(() => Date.now());
  const { data, error } = useQuery({ queryKey: ["my-trades"], queryFn: () => list(), enabled: tradeId != null, refetchInterval: tradeId ? 1000 : false });
  const trade = data?.find(t => t.id === tradeId);
  const remaining = trade ? Math.max(0, Math.ceil((new Date(trade.expires_at).getTime() - now) / 1000)) : 0;
  const settled = trade != null && trade.status !== "pending";
  useEffect(() => {
    if (!tradeId) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [tradeId]);
  useEffect(() => {
    if (trade && !settled && remaining === 0) void queryClient.invalidateQueries({ queryKey: ["my-trades"] });
    if (settled) void queryClient.invalidateQueries({ queryKey: ["my-account"] });
  }, [trade?.id, remaining, settled, queryClient]);
  const isLong = trade?.side === "long";
  const won = trade?.status === "won";
  const profit = trade ? Number(trade.payout) - Number(trade.amount) : 0;
  const priceText = (v: number | null) => v == null ? "--" : v.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const Direction = isLong ? ArrowUpRight : ArrowDownRight;
  const ResultIcon = won ? ArrowUpRight : ArrowDownRight;
  const name = marketQuotes.find(q => q.symbol === trade?.symbol)?.name ?? "Trade";
  return <Dialog open={tradeId != null} onOpenChange={open => { if (!open) onClose(); }}>
    <DialogContent className="w-[calc(100%-2rem)] max-w-lg gap-0 rounded-3xl border-0 p-5 shadow-xl sm:rounded-3xl sm:p-6">
      <div className="flex items-center gap-3 border-b border-border pb-4 pr-6">
        <BrandLogo className="size-12 shrink-0" />
        <div><DialogTitle className="text-xl">{settled ? "Trade Result" : name}</DialogTitle><DialogDescription className="mt-1">{trade?.symbol ?? "Loading trade…"}</DialogDescription></div>
      </div>
      {error && <p role="alert" className="py-4 text-sm text-destructive">{error.message}<Button variant="ghost" onClick={() => void queryClient.invalidateQueries({ queryKey: ["my-trades"] })}>Retry</Button></p>}
      {!trade && !error && <p role="status" className="py-10 text-center text-muted-foreground">Loading trade…</p>}
      {trade && <>
        {settled ? <div role="status" className={cn("flex flex-col items-center py-5", won ? "text-market-up" : "text-market-down")}>
          <div className={cn("mb-2 rounded-2xl p-3", won ? "bg-market-up/10" : "bg-market-down/10")}><ResultIcon className="size-10" /></div>
          <p className="text-4xl font-bold tabular-nums">{profit >= 0 ? "+" : "−"}${Math.abs(profit).toFixed(2)}</p>
          <span className={cn("mt-2 rounded-full px-5 py-1 text-base", won ? "bg-market-up/10" : "bg-market-down/10")}>{won ? "Profit" : "Loss"}</span>
        </div> : <div className="flex flex-col items-center py-5">
          <div className="relative size-44">
            <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden="true"><circle cx="60" cy="60" r="53" fill="none" className="stroke-muted" strokeWidth="8" /><circle cx="60" cy="60" r="53" fill="none" className="stroke-anniversary" strokeWidth="8" strokeLinecap="round" strokeDasharray={333} strokeDashoffset={333 * (1 - remaining / trade.duration)} /></svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center"><p className="text-4xl font-bold tabular-nums">{String(Math.floor(remaining / 60)).padStart(2, "0")}:{String(remaining % 60).padStart(2, "0")}</p><p role="status" className="mt-1 text-sm text-muted-foreground">{remaining > 0 ? "Time Left" : "Confirming result…"}</p></div>
          </div>
          <div className="mt-4 flex items-center gap-2 rounded-full bg-muted px-5 py-2 text-sm"><Direction className={cn("size-5", isLong ? "text-market-up" : "text-market-down")} /><strong className={isLong ? "text-market-up" : "text-market-down"}>{isLong ? "Call" : "Put"}</strong><span className="text-muted-foreground">· Trade Active</span></div>
        </div>}
        <dl className={cn("grid border-t border-border py-4", settled ? "grid-cols-2 gap-y-4" : "grid-cols-3")}>
          <div className="border-r border-border pr-3"><dt className="text-xs text-muted-foreground sm:text-sm">Investment</dt><dd className="mt-1 text-lg font-bold tabular-nums">${Number(trade.amount).toFixed(2)}</dd></div>
          <div className="px-3"><dt className="text-xs text-muted-foreground sm:text-sm">{settled ? "Latest reference price" : "Entry reference price"}</dt><dd className="mt-1 text-lg font-bold tabular-nums">{priceText(settled ? latestPrice : entryPrice)}</dd></div>
          <div className={settled ? "border-r border-border pr-3" : "border-l border-border pl-3"}><dt className="text-xs text-muted-foreground sm:text-sm">Direction</dt><dd className={cn("mt-1 flex items-center gap-1 text-lg font-bold", isLong ? "text-market-up" : "text-market-down")}><Direction className="size-5" />{isLong ? "Long" : "Short"}</dd></div>
          {settled && <div className="px-3"><dt className="text-xs text-muted-foreground sm:text-sm">Entry reference price</dt><dd className="mt-1 text-lg font-bold tabular-nums">{priceText(entryPrice)}</dd></div>}
        </dl>
        <p className="text-center text-[11px] leading-4 text-muted-foreground">Results are set by the administrator, not market movements.</p>
        {settled && <Button className="mt-4 h-12 w-full rounded-2xl bg-anniversary text-base font-semibold text-foreground hover:bg-anniversary/90" onClick={onClose}>Done</Button>}
      </>}
    </DialogContent>
  </Dialog>;
}