import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Minus, Plus, TrendingDown, TrendingUp } from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/brand-logo";
import { cn } from "@/lib/utils";
import { getAccount } from "@/lib/account.functions";
import { placeTrade } from "@/lib/trade.functions";
import { tradeTimes, validateTrade, type TradeInput } from "@/lib/trade-rules";
import { TradeStatusDialog } from "@/components/trade-status-dialog";

export type Side = "long" | "short";

export function OrderSheet({ side, open, onOpenChange, symbol, name, price, changePct, digits }: {
  side: Side; open: boolean; onOpenChange: (o: boolean) => void;
  symbol: string; name: string; price: number | null | undefined; changePct: number | null | undefined; digits: number;
}) {
  const [time, setTime] = useState(60);
  const [amount, setAmount] = useState("1");
  const [review, setReview] = useState(false);
  const [activeTrade, setActiveTrade] = useState<{ id: string; entryPrice: number | null } | null>(null);
  const request = useRef<{ key: string; id: string } | null>(null);
  const queryClient = useQueryClient();
  const readAccount = useServerFn(getAccount);
  const submit = useServerFn(placeTrade);
  const account = useQuery({ queryKey: ["my-account"], queryFn: () => readAccount(), enabled: open, refetchInterval: open ? 3000 : false });
  const balance = account.data ? Number(account.data.profile.balance) : null;
  const stake = Number(amount);
  const valid = Number.isFinite(stake) && stake >= 1 && Math.abs(stake * 100 - Math.round(stake * 100)) < 0.0001;
  const mutation = useMutation({
    mutationFn: () => {
      const key = `${symbol}:${side}:${time}:${amount}`;
      if (!request.current || request.current.key !== key) request.current = { key, id: crypto.randomUUID() };
      const input: TradeInput = { symbol, side, duration: time, amount: stake, requestId: request.current.id };
      const error = validateTrade(input);
      if (error) throw new Error(error);
      return submit({ data: input });
    },
    onSuccess: async (result) => {
      request.current = null;
      setReview(false);
      onOpenChange(false);
      setActiveTrade({ id: result.id, entryPrice: price ?? null });
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["my-account"] }), queryClient.invalidateQueries({ queryKey: ["my-trades"] }), queryClient.invalidateQueries({ queryKey: ["admin-trades"] })]);
    },
  });
  const up = (changePct ?? 0) >= 0;
  const isLong = side === "long";

  return <><Sheet open={open} onOpenChange={o => { if (mutation.isPending) return; setReview(false); mutation.reset(); onOpenChange(o); }}>
    <SheetContent side="bottom" className="mx-auto max-h-[90vh] max-w-lg overflow-y-auto rounded-t-2xl px-5 pb-6 pt-3">
      <div className="mx-auto mb-4 h-1 w-28 rounded-full bg-border" />
      <div className="flex items-center gap-3 border-b border-border pb-4">
        <BrandLogo className="size-11 shrink-0" />
        <div className="min-w-0 flex-1">
          <SheetTitle className="truncate text-base font-semibold">{name}</SheetTitle>
          <SheetDescription className="text-xs">{symbol} · {isLong ? "Long" : "Short"}</SheetDescription>
        </div>
        <div className="text-right">
          <p className="font-mono text-base font-semibold tabular-nums">{price == null ? "--" : `$${price.toFixed(digits)}`}</p>
          <p className={cn("flex items-center justify-end gap-1 text-xs tabular-nums", up ? "text-market-up" : "text-market-down")}>
            {up ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />}
            {changePct == null ? "--" : `${up ? "+" : ""}${changePct.toFixed(2)}%`}
          </p>
        </div>
      </div>

      <p className="mt-4 text-sm font-semibold">Time</p>
      <div className="mt-3 grid grid-cols-4 gap-2">
        {tradeTimes.map(t => <Button key={t.s} variant="ghost" disabled={review || mutation.isPending} onClick={() => setTime(t.s)} aria-pressed={time === t.s}
          className={cn("h-auto flex-col gap-1 rounded-lg border px-1 py-3 text-center", time === t.s ? "border-anniversary bg-anniversary/10" : "border-transparent bg-muted")}>
          <span className="block text-sm font-semibold">{t.s} s</span>
          <span className="block text-[10px] text-muted-foreground">Ror:{t.ror}%</span>
        </Button>)}
      </div>

      <div className="mt-6 flex justify-between text-sm"><span className="text-muted-foreground">Transaction Fees:</span><span className="text-anniversary">$ 0.00</span></div>

      <div className="mt-4 flex items-center rounded-lg bg-muted px-3 py-3">
        <Button variant="secondary" size="icon" disabled={review || mutation.isPending} className="size-7" aria-label="Decrease amount" onClick={() => setAmount(String(Math.max(1, Math.round((stake - 1) * 100) / 100)))}><Minus className="size-4" /></Button>
        <input aria-label="Amount" inputMode="decimal" disabled={review || mutation.isPending} value={amount} onChange={e => { if (/^\d*(\.\d{0,2})?$/.test(e.target.value)) setAmount(e.target.value); }}
          className="min-w-0 flex-1 bg-transparent text-center text-base outline-none" />
        <Button variant="secondary" size="icon" disabled={review || mutation.isPending} className="size-7" aria-label="Increase amount" onClick={() => setAmount(String(Math.max(1, Math.round((stake + 1) * 100) / 100)))}><Plus className="size-4" /></Button>
      </div>

      <div className="mt-4 flex justify-between text-sm"><span className="text-muted-foreground">Available Balance:</span><span className="text-anniversary">{balance == null ? "--" : balance.toFixed(2)} USD</span></div>
      {account.error && <p role="alert" className="mt-3 text-sm text-destructive">{account.error.message}</p>}
      {mutation.error && <p role="alert" className="mt-3 text-sm text-destructive">{mutation.error.message}</p>}
      {balance != null && valid && stake > balance && <p role="alert" className="mt-3 text-sm text-destructive">Insufficient available balance.</p>}
      {review && <p className="mt-3 text-sm font-semibold">Confirm {isLong ? "Long" : "Short"} · {stake.toFixed(2)} USD · {time}s</p>}
      <Button disabled={!valid || balance == null || stake > balance || mutation.isPending || account.isError} onClick={() => review ? mutation.mutate() : setReview(true)} className={cn("mt-5 h-12 w-full rounded-lg text-base font-semibold text-primary-foreground", isLong ? "bg-market-up hover:bg-market-up/90" : "bg-market-down hover:bg-market-down/90")}>{mutation.isPending ? "Placing trade…" : review ? "Confirm trade" : "Continue"}</Button>
      {review && <Button variant="ghost" className="mt-2 w-full" disabled={mutation.isPending} onClick={() => setReview(false)}>Cancel</Button>}
    </SheetContent>
  </Sheet><TradeStatusDialog tradeId={activeTrade?.id ?? null} entryPrice={activeTrade?.entryPrice ?? null} latestPrice={price ?? null} digits={digits} onClose={() => setActiveTrade(null)} /></>;
}
