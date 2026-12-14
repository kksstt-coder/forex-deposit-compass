import { Link } from "@tanstack/react-router";
import { CandlestickChart, ChartNoAxesCombined, Home, UserRound } from "lucide-react";

const items = [
  { label: "Home", to: "/dashboard", icon: Home },
  { label: "Market", to: "/quotes", icon: ChartNoAxesCombined },
  { label: "Trade", to: "/charts", icon: CandlestickChart },
  { label: "Profile", to: "/profile-settings", icon: UserRound },
] as const;

export function AccountMobileNav() {
  return <nav aria-label="Account navigation" className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg md:hidden">
    <div className="mx-auto flex h-16 max-w-xl items-stretch">
      {items.map(({ label, to, icon: Icon }) => <Link key={label} to={to} aria-label={label} activeOptions={{ exact: true }} className="flex flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors" activeProps={{ className: "text-primary" }} inactiveProps={{ className: "text-muted-foreground" }}>
        <Icon className="size-5" />
        <span>{label}</span>
      </Link>)}
    </div>
  </nav>;
}
