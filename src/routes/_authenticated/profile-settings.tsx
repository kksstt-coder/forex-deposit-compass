import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  Check,
  ChevronRight,
  CircleHelp,
  Contact,
  Copy as CopyIcon,
  CopyPlus,
  Eye,
  EyeOff,
  Headset,
  Info,
  Landmark,
  LogOut,
  Mail,
  MessageSquareText,
  Settings,
  ShieldCheck,
  UsersRound,
  WalletCards,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { AccountSidebar } from "@/components/account-sidebar";
import { AccountMobileNav } from "@/components/account-mobile-nav";
import { KycUploadDialog } from "@/components/kyc-upload-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { BrandLogo } from "@/components/brand-logo";
import { getAccount } from "@/lib/account.functions";
import { getKyc } from "@/lib/kyc.functions";
import { supabase } from "@/integrations/supabase/client";

const accountQuery = queryOptions({ queryKey: ["my-account"], queryFn: () => getAccount() });
const kycQuery = queryOptions({ queryKey: ["my-kyc"], queryFn: () => getKyc() });
const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export const Route = createFileRoute("/_authenticated/profile-settings")({
  loader: async ({ context }) => { await Promise.all([context.queryClient.ensureQueryData(accountQuery), context.queryClient.ensureQueryData(kycQuery)]); },
  head: () => ({ meta: [{ title: "Profile Settings & Verification — VW Markets" }, { name: "description", content: "Your VW Markets identity verification and document submission status." }, { property: "og:title", content: "Profile Settings & Verification — VW Markets" }, { property: "og:description", content: "Manage your VW Markets identity verification documents." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: ProfileSettings,
});

function MenuCard({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <section className={`min-w-0 overflow-hidden rounded-2xl border border-border/50 bg-background ${className}`}>{children}</section>;
}

function MenuButton({ icon: Icon, title, subtitle, iconClassName = "", onClick }: { icon: LucideIcon; title: string; subtitle?: string; iconClassName?: string; onClick: () => void }) {
  return <button type="button" className="flex min-h-16 w-full items-center gap-3 px-4 py-3 md:min-h-20 md:gap-4 md:px-5 md:py-4 text-left transition-colors hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring" onClick={onClick}>
    <span className={`flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary md:size-11 ${iconClassName}`}><Icon className="size-5" /></span>
    <span className="min-w-0 flex-1"><span className="block break-words text-sm font-medium leading-5 md:text-base">{title}</span>{subtitle && <span className="mt-1 block break-words text-xs leading-5 text-muted-foreground md:text-sm">{subtitle}</span>}</span>
    <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
  </button>;
}

function ProfileSettings() {
  const { data: { profile, referrals } } = useSuspenseQuery(accountQuery);
  const { data: submission } = useSuspenseQuery(kycQuery);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [upload, setUpload] = useState(false);
  const [tab, setTab] = useState("Personal Details");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [resetBusy, setResetBusy] = useState(false);
  const [logoutBusy, setLogoutBusy] = useState(false);
  const [balanceHidden, setBalanceHidden] = useState(false);
  const [copied, setCopied] = useState(false);
  const name = [profile.first_name, profile.middle_name, profile.last_name].filter(Boolean).join(" ");
  const displayName = name || String(profile.email).split("@")[0] || "Trader";
  const initial = displayName.trim().charAt(0).toUpperCase() || "V";
  const accounts = () => { void navigate({ to: "/dashboard" }); };
  const verification = !submission
    ? { title: "Complete Personal Information", description: "Thank you for choosing VW Markets. Please provide complete and accurate information so we can complete your identity verification and enable full access to your account." }
    : submission.status === "pending"
      ? { title: "Verification Pending", description: "Your documents have been submitted and are awaiting review. We will keep your current verification status visible here." }
      : submission.status === "approved"
        ? { title: "Identity Verified", description: "Your identity verification is complete. Your submitted documents remain securely stored." }
        : { title: "Verification Rejected", description: "Your documents were not approved. Please contact customer service for help with your verification." };

  function openSettings(selectedTab = "Personal Details") {
    setTab(selectedTab);
    setSettingsOpen(true);
  }

  function startVerification() {
    setSettingsOpen(false);
    setUpload(true);
  }

  async function logout() {
    if (logoutBusy) return;
    setLogoutBusy(true);
    const { error } = await supabase.auth.signOut();
    if (error) { setNotice("Unable to sign out. Please try again."); setLogoutBusy(false); return; }
    await queryClient.cancelQueries();
    queryClient.clear();
    await navigate({ to: "/", replace: true });
  }

  async function resetPassword() {
    if (!profile.email) return;
    setResetBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(profile.email, { redirectTo: `${window.location.origin}/reset-password` });
    setNotice(error ? "Unable to send the reset email. Please try again." : "Password reset email sent.");
    setResetBusy(false);
  }

  async function copyInviteCode() {
    try {
      await navigator.clipboard.writeText(profile.invite_code);
      setCopied(true);
    } catch {
      setNotice(`Your invitation code is ${profile.invite_code}.`);
    }
  }

  const unavailable = (service: string) => setNotice(`${service} is not connected yet.`);

  return <div className="account-layout min-h-screen bg-account-background pb-24 md:pb-8">
    <AccountSidebar userName={name || String(profile.email)} onLogout={logout} onAccounts={accounts} onSelect={label => { if (label === "Deposit") { void navigate({ to: "/deposit" }); return; } unavailable(label); }} />
    <div className="account-content min-w-0 md:ml-[216px] xl:ml-[280px] 2xl:ml-[320px]">
      <header className="border-b border-border/60 bg-background">
        <div className="mx-auto grid h-16 w-full max-w-[820px] grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-4 md:h-24 md:px-8">
          <div className="flex min-w-0 items-center gap-1">
            <h1 className="text-2xl font-bold tracking-tight md:text-4xl">Menu</h1>
            <Button variant="ghost" size="icon" className="size-10 shrink-0 rounded-full text-muted-foreground" aria-label={balanceHidden ? "Show wallet balance" : "Hide wallet balance"} onClick={() => setBalanceHidden(value => !value)}>{balanceHidden ? <EyeOff /> : <Eye />}</Button>
          </div>
          <div className="flex shrink-0 gap-2">
            <Button variant="secondary" size="icon" className="size-10 rounded-full md:size-11" aria-label="Messages" onClick={() => unavailable("Messages")}><Mail /></Button>
            <Button variant="secondary" size="icon" className="size-10 rounded-full md:size-11" aria-label="Open settings" onClick={() => openSettings()}><Settings /></Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full min-w-0 max-w-[820px] px-3 pt-3 sm:px-4 md:px-8 md:pt-6">
        <div className="space-y-2.5 md:space-y-3">
          <MenuCard>
            <button type="button" className="flex min-h-20 w-full items-center gap-3 px-4 py-4 md:min-h-24 md:gap-4 md:px-5 md:py-5 text-left transition-colors hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring" onClick={() => openSettings()}>
              <Avatar className="size-12 shrink-0 border border-border/60 md:size-16"><AvatarFallback className="bg-primary/10 text-xl font-bold text-primary md:text-2xl">{initial}</AvatarFallback></Avatar>
              <span className="min-w-0 flex-1"><strong className="block truncate text-lg md:text-xl">{displayName}</strong><span className="mt-1 block truncate text-sm text-muted-foreground">@{profile.invite_code}</span></span>
              <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
            </button>
          </MenuCard>

          <MenuCard className="px-4 py-5 text-center md:px-8 md:py-7">
            <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary"><Contact className="size-6" /></span>
            <h2 className="mx-auto mt-3 max-w-sm break-words text-xl font-bold leading-tight md:mt-5 md:text-3xl">{verification.title}</h2>
            <p className="mx-auto mt-2 max-w-xl text-xs leading-5 text-muted-foreground md:mt-3 md:text-base md:leading-6">{verification.description}</p>
            {!submission && <Button className="mt-4 min-h-11 h-auto w-full whitespace-normal rounded-xl px-3 py-3 text-sm font-bold md:mt-6 md:min-h-12 md:text-base" onClick={startVerification}>Verify Your Identity</Button>}
            {submission?.status === "pending" && <Button className="mt-4 min-h-11 h-auto w-full whitespace-normal rounded-xl px-3 py-3 text-sm font-bold md:mt-6 md:min-h-12 md:text-base" disabled>Verification Pending</Button>}
            {submission?.status === "rejected" && <Button variant="outline" className="mt-4 min-h-11 h-auto w-full whitespace-normal rounded-xl px-3 py-3 text-sm font-bold md:mt-6 md:min-h-12 md:text-base" onClick={() => unavailable("Customer Service")}>Contact Customer Service</Button>}
          </MenuCard>

          <MenuCard>
            <MenuButton icon={WalletCards} title="Wallet Balance" subtitle={balanceHidden ? "•••••• USD" : `${currency.format(Number(profile.balance))} USD`} iconClassName="text-market-up" onClick={() => { void navigate({ to: "/deposit" }); }} />
          </MenuCard>

          <MenuCard>
            <MenuButton icon={CopyPlus} title="Copy Trading" subtitle="Follow experienced traders" iconClassName="text-primary" onClick={() => unavailable("Copy Trading")} />
          </MenuCard>

          <MenuCard>
            <MenuButton icon={Landmark} title="Receiving Accounts" subtitle="Manage your linked bank accounts and digital wallets for payouts." iconClassName="text-quote-bid" onClick={() => unavailable("Receiving Accounts")} />
          </MenuCard>

          <MenuCard>
            <div className="flex min-h-16 items-center gap-3 px-4 py-3 md:min-h-20 md:gap-4 md:px-5 md:py-4">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary md:size-11 text-primary"><UsersRound className="size-5" /></span>
              <div className="min-w-0 flex-1"><h2 className="text-sm font-medium md:text-base">My Referrals</h2><p className="mt-1 break-words text-xs leading-5 text-muted-foreground md:text-sm">{referrals} invited {referrals === 1 ? "user" : "users"} · {profile.invite_code}</p></div>
              <Button variant="secondary" size="icon" className="size-11 shrink-0 rounded-full" aria-label="Copy invitation code" onClick={copyInviteCode}>{copied ? <Check /> : <CopyIcon />}</Button>
            </div>
          </MenuCard>

          <MenuCard className="divide-y divide-border/60">
            <MenuButton icon={Headset} title="Customer Service" onClick={() => unavailable("Customer Service")} />
            <MenuButton icon={ShieldCheck} title="Fraud Prevention" onClick={() => setNotice("Never share your password or verification codes. VW Markets support will never ask for them.")} />
            <MenuButton icon={MessageSquareText} title="Suggestions and Feedback" onClick={() => unavailable("Suggestions and Feedback")} />
            <MenuButton icon={CircleHelp} title="Help Center" onClick={() => unavailable("Help Center")} />
          </MenuCard>

          <MenuCard><MenuButton icon={Settings} title="Settings" onClick={() => openSettings()} /></MenuCard>
          <MenuCard><MenuButton icon={Info} title="About Us" onClick={() => setNotice("VW Markets Limited is registered in Seychelles and authorized by the Financial Services Authority under License Number SD062.")} /></MenuCard>
        </div>

        <div className="my-6 flex items-center justify-center gap-4 text-muted-foreground/50" aria-label="VW Markets"><span className="h-px w-10 bg-border" /><BrandLogo className="h-10 w-16 grayscale" /><span className="h-px w-10 bg-border" /></div>
      </main>
    </div>

    <AccountMobileNav />

    <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
      <DialogContent className="max-h-[calc(100dvh_-_32px)] w-[calc(100%_-_24px)] max-w-2xl overflow-y-auto rounded-2xl p-4 md:p-6">
        <DialogHeader><DialogTitle>Profile Settings</DialogTitle><DialogDescription>Manage your personal information, verification and account security.</DialogDescription></DialogHeader>
        <nav aria-label="Profile settings" className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-3">{["Personal Details", "Contact Information", "KYC", "Security", "Two-Factor Auth", "Address Book"].map(label => <Button key={label} variant={tab === label ? "default" : "outline"} size="sm" className="min-h-10 h-auto min-w-0 whitespace-normal rounded-xl px-2 py-2 text-xs leading-4 sm:text-sm" onClick={() => setTab(label)}>{label}</Button>)}</nav>
        <section className="rounded-xl border border-border/60 p-4 text-sm">
          {tab === "Personal Details" ? <dl className="space-y-4"><div><dt className="text-muted-foreground">Full name</dt><dd className="mt-1 break-words font-medium">{name || "—"}</dd></div><div><dt className="text-muted-foreground">Country / Region</dt><dd className="mt-1 break-words font-medium">{profile.country || "—"}</dd></div><div><dt className="text-muted-foreground">Customer ID</dt><dd className="mt-1 break-all font-medium">{profile.invite_code}</dd></div></dl>
            : tab === "Contact Information" ? <dl className="space-y-4"><div><dt className="text-muted-foreground">Email</dt><dd className="mt-1 break-all font-medium">{profile.email}</dd></div><div><dt className="text-muted-foreground">Phone number</dt><dd className="mt-1 break-words font-medium">{profile.phone || "—"}</dd></div></dl>
              : tab === "KYC" ? <div><h3 className="text-base font-bold">{verification.title}</h3><p className="mt-2 leading-6 text-muted-foreground">{verification.description}</p>{!submission && <Button className="mt-4" onClick={startVerification}>Upload Documents</Button>}{submission && <p className="mt-4 text-xs text-muted-foreground">Submitted: {new Date(submission.created_at).toLocaleDateString()}</p>}</div>
                : tab === "Security" ? <Button variant="outline" disabled={resetBusy} onClick={resetPassword}>{resetBusy ? "Sending…" : "Reset Password"}</Button>
                  : <p className="text-muted-foreground">{tab === "Address Book" ? "No saved addresses." : "Two-factor authentication is not configured."}</p>}
        </section>
        <Button variant="outline" className="w-full" disabled={logoutBusy} onClick={logout}><LogOut />{logoutBusy ? "Signing out…" : "Sign Out"}</Button>
      </DialogContent>
    </Dialog>

    <KycUploadDialog open={upload} onOpenChange={setUpload} onSubmitted={async () => { await queryClient.invalidateQueries({ queryKey: ["my-kyc"] }); }} />
    <Dialog open={!!notice} onOpenChange={value => { if (!value) setNotice(""); }}><DialogContent className="w-[calc(100%_-_24px)] max-w-sm rounded-2xl"><DialogHeader><DialogTitle>VW Markets</DialogTitle><DialogDescription className="leading-6">{notice}</DialogDescription></DialogHeader></DialogContent></Dialog>
  </div>;
}
