import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, Search, X } from "lucide-react";
import { z } from "zod";
import { AccountMobileNav } from "@/components/account-mobile-nav";
import { Button } from "@/components/ui/button";
import { filterQuotes } from "@/lib/market-quotes";
import { getLiveQuotes } from "@/lib/market-quotes.functions";
import { quoteStatus } from "@/lib/live-quote-validation";
import { cn } from "@/lib/utils";
import gold from "@/assets/market/gold.webp.asset.json";
import silver from "@/assets/market/silver.webp.asset.json";
import eurusd from "@/assets/market/eurusd.webp.asset.json";
import gbpusd from "@/assets/market/gbpusd.webp.asset.json";
import audusd from "@/assets/market/audusd.webp.asset.json";
import nzdusd from "@/assets/market/nzdusd.webp.asset.json";
import usdjpy from "@/assets/market/usdjpy.webp.asset.json";
import usdcad from "@/assets/market/usdcad.webp.asset.json";

const icons: Record<string, string> = { XAUUSD: gold.url, XAGUSD: silver.url, EURUSD: eurusd.url, GBPUSD: gbpusd.url, AUDUSD: audusd.url, NZDUSD: nzdusd.url, USDJPY: usdjpy.url, USDCAD: usdcad.url };
const symbolOrder = ["XAUUSD", "XAGUSD", "EURUSD", "GBPUSD", "AUDUSD", "NZDUSD", "USDJPY", "USDCAD", "USDCHF"];
const categories = [{ label: "Watchlist", group: "All" }, { label: "Forex", group: "Forex" }, { label: "Commodities", group: "Metals" }];
const liveQuotesQuery = queryOptions({ queryKey: ["live-market-quotes"], queryFn: () => getLiveQuotes(), staleTime: 10_000, refetchInterval: 10_000, retry: 1 });

export const Route = createFileRoute("/_authenticated/quotes")({
  validateSearch: z.object({ q: z.string().optional(), category: z.string().optional() }),
  loader: ({ context }) => context.queryClient.ensureQueryData(liveQuotesQuery),
  head: () => ({ meta: [
    { title: "Markets — VW Markets" },
    { name: "description", content: "Browse Forex, gold and silver with current Swissquote broker prices." },
    { property: "og:title", content: "Markets — VW Markets" },
    { property: "og:description", content: "Browse current Forex major pairs, XAUUSD gold and XAGUSD silver broker quotes." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Quotes,
});

function Quotes() {
  const { data, error: feedError } = useSuspenseQuery(liveQuotesQuery);
  const navigate = Route.useNavigate();
  const { q = "", category } = Route.useSearch();
  const group = categories.some(item => item.group === category) ? category ?? "All" : "All";
  const [searchOpen, setSearchOpen] = useState(Boolean(q));
  const [expanded, setExpanded] = useState("");
  const quotes = filterQuotes(q, group).map(instrument => ({ ...instrument, ...data.quotes.find(item => item.symbol === instrument.symbol) }))
    .sort((a, b) => symbolOrder.indexOf(a.symbol) - symbolOrder.indexOf(b.symbol));
  const available = data.quotes.filter(item => item.timestamp !== null);
  const status = available.length === 0 ? "Unavailable" : available.every(item => item.timestamp !== null && quoteStatus(item.timestamp, data.checkedAt) === "Live") ? "Live" : available.some(item => item.timestamp !== null && quoteStatus(item.timestamp, data.checkedAt) === "Market closed") ? "Market closed" : "Delayed";
  return <div className="min-h-screen bg-muted/60 pb-24 text-foreground">
    <div className="mx-auto min-h-[calc(100vh-6rem)] max-w-5xl bg-background">
      <header className="px-4 pt-6 md:px-8 md:pt-8">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Link to="/dashboard" aria-label="Back to My Accounts" className="hidden rounded-full p-2 text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring md:inline-flex"><ArrowLeft className="size-5" /></Link>
            <h1 className="text-[28px] font-bold tracking-tight md:text-4xl">Markets</h1>
          </div>
          <Button variant="secondary" size="icon" className="size-11 rounded-full" aria-label={searchOpen ? "Close market search" : "Open market search"} aria-expanded={searchOpen} onClick={() => setSearchOpen(open => !open)}>{searchOpen ? <X className="size-5" /> : <Search className="size-6" />}</Button>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground"><span>{data.source}</span><span role="status">{feedError ? "Connection lost" : status} · 10s refresh</span></div>
        {feedError && <p role="alert" className="mt-2 text-xs text-destructive">Price connection lost. Displayed quotes are the last received values.</p>}
        {searchOpen && <label className="mt-4 flex h-11 items-center gap-3 rounded-lg border border-input px-3"><Search className="size-4 shrink-0 text-muted-foreground" /><input aria-label="Search symbols" placeholder="Search symbols" value={q} onChange={event => navigate({ search: previous => ({ ...previous, q: event.target.value || undefined }), replace: true })} className="min-w-0 flex-1 bg-transparent text-sm outline-hidden" /></label>}
      </header>
      <main>
        <div className="mt-5 flex gap-6 overflow-x-auto border-b-[3px] border-muted px-4 md:gap-10 md:px-8" role="group" aria-label="Instrument category">{categories.map(item => <button key={item.group} aria-pressed={group === item.group} onClick={() => navigate({ search: previous => ({ ...previous, category: item.group === "All" ? undefined : item.group }) })} className={cn("shrink-0 border-b-2 px-0 pb-3 text-base focus-visible:outline-2 focus-visible:outline-ring md:text-lg", group === item.group ? "border-foreground font-semibold" : "border-transparent text-muted-foreground")}>{item.label}</button>)}</div>
        <div className="flex justify-end gap-4 px-4 py-2 text-[10px] text-muted-foreground md:px-8"><span>Price (Bid)</span><span className="w-[76px] text-center md:w-24">24h change</span></div>
        <div>{quotes.map((quote, index) => <div key={quote.symbol} className="border-b border-border/40">
          <button aria-label={`${quote.symbol} details`} aria-expanded={expanded === quote.symbol} className="grid min-h-[76px] w-full grid-cols-[minmax(0,1fr)_auto_76px] items-center gap-2 px-4 py-4 text-left transition-colors hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-ring md:min-h-[90px] md:grid-cols-[minmax(0,1fr)_auto_96px] md:gap-5 md:px-8" onClick={() => setExpanded(current => current === quote.symbol ? "" : quote.symbol)}>
            <span className="flex min-w-0 items-center gap-2.5 md:gap-4">
              {icons[quote.symbol] ? <img src={icons[quote.symbol]} alt="" width={40} height={40} decoding="async" loading={index < 6 ? "eager" : "lazy"} className="size-9 shrink-0 rounded-full object-contain md:size-11" /> : <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-bold md:size-11">CHF</span>}
              <strong className="truncate text-[16px] font-semibold tracking-tight md:text-xl">{quote.symbol}</strong>
            </span>
            <span className="text-right text-[18px] font-medium tracking-tight tabular-nums md:text-2xl">{quote.bid?.toFixed(quote.digits) ?? "—"}</span>
            <span aria-label="24h change unavailable" title="The price feed does not provide daily percentage changes" className="rounded-sm bg-muted px-2 py-1 text-center text-base font-medium tabular-nums text-muted-foreground md:text-lg">—</span>
          </button>
          {expanded === quote.symbol && <div className="bg-muted/50 px-4 py-4 md:px-8"><p className="mb-3 text-sm font-medium">{quote.name}</p><dl className="grid grid-cols-2 gap-4 text-xs md:grid-cols-4"><div><dt className="text-muted-foreground">Bid / Ask</dt><dd className="mt-1 font-semibold tabular-nums">{quote.bid?.toFixed(quote.digits) ?? "—"} / {quote.ask?.toFixed(quote.digits) ?? "—"}</dd></div><div><dt className="text-muted-foreground">Spread (points)</dt><dd className="mt-1 font-semibold">{quote.ask != null && quote.bid != null ? Math.round((quote.ask - quote.bid) * 10 ** quote.digits) : "—"}</dd></div><div><dt className="text-muted-foreground">Quote time (UTC)</dt><dd className="mt-1 font-semibold">{quote.timestamp ? new Date(quote.timestamp).toISOString().replace("T", " ").slice(0, 19) : "—"}</dd></div><div><dt className="text-muted-foreground">Status</dt><dd className="mt-1 font-semibold">{quote.timestamp ? quoteStatus(quote.timestamp, data.checkedAt) : "Unavailable"}</dd></div></dl></div>}
        </div>)}</div>
        {quotes.length === 0 && <p role="status" className="px-4 py-12 text-center text-sm text-muted-foreground">No symbols found</p>}
        <p className="px-4 py-4 text-[11px] leading-relaxed text-muted-foreground md:px-8">Broker bid prices · Daily percentage changes are not available from this feed. Tap a symbol for bid, ask and quote details.</p>
      </main>
    </div>
    <AccountMobileNav />
  </div>;
}
