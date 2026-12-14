import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Users, ArrowDownToLine, ArrowUpFromLine, CandlestickChart } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { getAdminAccess } from "@/lib/admin.functions";
import { DepositAdmin } from "@/components/admin-deposits";
import { TradeAdmin } from "@/components/admin-trades";
import { Button } from "@/components/ui/button";

const accessQuery = queryOptions({ queryKey: ["admin-access"], queryFn: () => getAdminAccess() });
const sections = [
  { name: "User Query", icon: Users },
  { name: "Deposit", icon: ArrowDownToLine },
  { name: "Withdrawal", icon: ArrowUpFromLine },
  { name: "Trade Control", icon: CandlestickChart },
];

export const Route = createFileRoute("/_authenticated/admin")({
  loader: ({ context }) => context.queryClient.ensureQueryData(accessQuery).then(() => undefined),
  head: () => ({ meta: [{ title: "Admin Panel — VW Markets" }, { name: "description", content: "VW Markets administration panel." }, { property: "og:title", content: "Admin Panel — VW Markets" }, { property: "og:description", content: "VW Markets administration panel." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: AdminPage,
});

function AdminPage() {
  const { data } = useSuspenseQuery(accessQuery);
  const [active, setActive] = useState("User Query");
  if (!data.isAdmin) return <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center"><h1 className="text-xl font-semibold">Access denied</h1><p className="text-muted-foreground">This page is for administrators only.</p><Link to="/dashboard" className="text-primary underline">Back to My Accounts</Link></main>;
  return <div className="min-h-screen bg-muted/30 md:flex">
    <aside className="border-b border-border bg-background md:min-h-screen md:w-64 md:border-b-0 md:border-r">
      <div className="flex items-center gap-2 p-4"><BrandLogo className="size-9" /><strong>Admin Panel</strong></div>
      <nav className="flex gap-1 overflow-x-auto px-2 pb-2 md:flex-col">
        {sections.map(({ name, icon: Icon }) => <Button variant={active === name ? "default" : "ghost"} key={name} onClick={() => setActive(name)} className="shrink-0 justify-start gap-3"><Icon className="size-4" />{name}</Button>)}
      </nav>
    </aside>
    <main className="min-w-0 flex-1 p-4 md:p-6"><h1 className="mb-4 text-2xl font-semibold">{active}</h1>{active === "Deposit" && <DepositAdmin />}{active === "Trade Control" && <TradeAdmin />}</main>
  </div>;
}
