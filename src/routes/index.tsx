import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Mail, Eye, EyeOff, Check, Globe, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { checkInviteCode } from "@/lib/signup-validation";
import { BrandLogo } from "@/components/brand-logo";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { loginText, type LoginLanguage } from "@/lib/login-language";
import bg from "@/assets/login-bg.jpg.asset.json";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Sign In — VW Markets" },
      { name: "description", content: "Sign in to your VW Markets account and start the adventure." },
      { property: "og:title", content: "Sign In — VW Markets" },
      { property: "og:description", content: "Sign in to your VW Markets account and start the adventure." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});


function Index() {
  const [language, setLanguage] = useState<LoginLanguage>("en");
  const t = (text: string) => loginText(language, text);
  useEffect(() => {
    const saved = window.localStorage.getItem("vw-login-language");
    if (saved === "en" || saved === "my") setLanguage(saved);
  }, []);
  function changeLanguage(value: string) {
    if (value !== "en" && value !== "my") return;
    setLanguage(value);
    window.localStorage.setItem("vw-login-language", value);
  }
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reset, setReset] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true); setError(""); setNotice("");
    try {
      const email = String(form.get("email") || "").trim();
      if (reset) {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) throw error;
        setNotice("If an account exists, a password reset link has been sent. Please check your email.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password: String(form.get("password") || "") });
        if (error) throw error;
        await navigate({ to: "/dashboard", replace: true });
      }
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to sign in. Please try again."); }
    finally { setBusy(false); }
  }
  const [show, setShow] = useState(false);
  
  const [mode, setMode] = useState<"signin" | "create">("signin");
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    panelRef.current?.scrollTo({ top: 0 });
    if (typeof window !== "undefined") window.scrollTo({ top: 0 });
  }, [mode]);

  return (
    <div className="relative min-h-dvh w-full bg-background">
      <img
        src={bg.url} fetchPriority="high"
        alt=""
        width={1920}
        height={1088}
        className="fixed inset-0 h-full w-full object-cover"
      />
      <div className="relative flex min-h-dvh flex-col" lang={language}>
      <header className="mx-auto grid w-full max-w-[1640px] grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-4 py-3 text-login-foreground sm:px-10 lg:px-[7%]">
        <div className="flex min-w-0 items-center gap-2">
          <BrandLogo className="h-9 w-14 shrink-0 sm:h-10 sm:w-16" />
          <span className="text-base font-bold leading-tight sm:text-lg">VW<span className="block text-xs font-normal">Markets</span></span>
        </div>
        <Select value={language} onValueChange={changeLanguage}>
          <SelectTrigger aria-label="Language" className="w-auto shrink-0 gap-2 border-none text-login-foreground shadow-none"><Globe className="size-4" /><SelectValue /></SelectTrigger>
          <SelectContent align="end"><SelectItem value="en">English</SelectItem><SelectItem value="my">မြန်မာ</SelectItem></SelectContent>
        </Select>
      </header>
      <main className="flex flex-1 items-center justify-center px-3 pt-2 pb-6 sm:px-10 sm:py-8 lg:justify-end lg:px-0 lg:pr-[16%]">
        <div
          ref={panelRef}
          className="min-w-0 w-full max-w-[560px] rounded-2xl bg-card px-4 py-5 shadow-2xl sm:rounded-3xl sm:px-8 sm:py-8"
        >
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-background shadow-sm sm:h-20 sm:w-20">
            <BrandLogo className="h-9 w-11 sm:h-12 sm:w-16" />
          </div>

          {mode === "signin" ? (
            <>
              <h1 className="mt-4 text-center text-xl font-bold leading-snug text-foreground sm:text-2xl">
                {t(reset ? "Reset password" : "Welcome to VW Markets")}
              </h1>
              <p className="mt-2 text-center text-sm text-muted-foreground sm:text-base">
                {t("Please sign-in to your account and start the adventure")}
              </p>

              <form className="mt-5" aria-busy={busy} onSubmit={submit}>
                <fieldset disabled={busy} className="min-w-0 space-y-4">
                <div>
                  <label htmlFor="email" className="mb-2 block text-sm font-semibold text-foreground">{t("Email")}</label>
                  <div className="flex h-12 items-center rounded-xl border border-border bg-background px-3 sm:h-14 sm:px-4">
                    <input id="email" name="email" required autoComplete="email" type="email" placeholder={t("Enter your email")}  className="min-w-0 flex-1 bg-transparent text-base font-medium text-foreground outline-none placeholder:text-muted-foreground" />
                    <Mail className="h-5 w-5 shrink-0 text-muted-foreground" />
                  </div>
                </div>
                <div hidden={reset}>
                  <label htmlFor="password" className="mb-2 block text-sm font-semibold text-foreground">{t("Password")}</label>
                  <div className="flex h-12 items-center rounded-xl border border-border bg-background px-3 sm:h-14 sm:px-4">
                    <input id="password" name="password" required={!reset} autoComplete="current-password" type={show ? "text" : "password"} placeholder={t("Enter your password")}  className="min-w-0 flex-1 bg-transparent text-base font-medium text-foreground outline-none placeholder:text-muted-foreground" />
                    <Button type="button" variant="ghost" size="icon" onClick={() => setShow(!show)} aria-label="Toggle password" className="shrink-0 text-muted-foreground">
                      {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                    </Button>
                  </div>
                </div>
                <div className="flex justify-end">
                  <Button type="button" variant="link" onClick={() => { setReset(!reset); setError(""); setNotice(""); }}>{t(reset ? "Back to Sign In" : "Reset password")}</Button>
                </div>
                {error && <p role="alert" className="break-words text-sm text-destructive">{error}</p>}
                {notice && <p role="status" className="break-words text-sm text-foreground">{notice}</p>}
                <Button type="submit" disabled={busy} aria-label={t(busy ? (reset ? "Sending…" : "Signing in…") : reset ? "Send reset link" : "Sign In")} className="min-h-12 w-full whitespace-normal rounded-full bg-primary px-4 py-3 text-base font-bold text-primary-foreground shadow-lg transition hover:opacity-90 sm:min-h-14">
                  {busy && <LoaderCircle aria-hidden="true" className="size-5 shrink-0 animate-spin motion-reduce:animate-none" />}
                  <span role={busy ? "status" : undefined}>{t(busy ? (reset ? "Sending…" : "Signing in…") : reset ? "Send reset link" : "Sign In")}</span>
                </Button>
                <div className="flex items-center gap-2">
                  <span className="h-px flex-1 bg-border" />
                  <span className="min-w-0 text-center text-xs text-muted-foreground sm:text-sm">{t("Don't have an account yet?")}</span>
                  <span className="h-px flex-1 bg-border" />
                </div>
                <div className="pt-2 text-center text-sm font-semibold text-foreground sm:text-base">
                  <Button type="button" variant="link" onClick={() => setMode("create")} className="h-auto min-h-11 max-w-full whitespace-normal text-center text-foreground hover:underline">{t("Create Live Account")}</Button>
                </div>
                </fieldset>
              </form>
            </>
          ) : (
            <CreateAccountPanel onBack={() => setMode("signin")} language={language} />
          )}
        </div>
      </main>
      </div>
    </div>
  );
}

function CreateAccountPanel({ onBack, language }: { onBack: () => void; language: LoginLanguage }) {
  const t = (text: string) => loginText(language, text);
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  async function signup(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError(""); setBusy(true);
    try {
      const password = String(form.get("regPassword") || "");
      if (password !== form.get("confirmPassword")) throw new Error("Passwords do not match.");
      const invite_code = await checkInviteCode(String(form.get("invite") || ""), async (_code) => {
        const { data, error } = await supabase.rpc("invite_code_exists", { _code });
        if (error) throw new Error("Unable to check invite code. Please try again.");
        return data === true;
      });
      const { data, error } = await supabase.auth.signUp({
        email: String(form.get("regEmail") || "").trim(), password,
        options: { emailRedirectTo: window.location.origin, data: {
          first_name: String(form.get("firstName") || "").trim(), middle_name: String(form.get("middleName") || "").trim(),
          last_name: String(form.get("lastName") || "").trim(), phone: String(form.get("phone") || "").trim(), country: form.get("country"), invite_code,
        } },
      });
      if (error) throw error;
      if (data.session) await navigate({ to: "/dashboard", replace: true });
      else setNotice("Check your email to confirm your account before signing in.");
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to create account."); }
    finally { setBusy(false); }
  }
  const [showPw, setShowPw] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const labelCls = "mb-2 block text-xs font-semibold text-foreground";
  const inputCls =
    "h-12 min-w-0 w-full rounded-lg border border-border bg-background px-3 text-base font-medium text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <div className="mx-auto w-full max-w-[520px]">
      <h2 className="mt-4 text-center text-xl font-bold leading-snug text-foreground sm:text-2xl">{t("Create account")}</h2>
      <p className="mt-2 text-center text-xs text-muted-foreground">
        {t("Provide your details to begin your trading journey with us.")}
      </p>

      <div className="mt-5 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2 border-b border-border pb-3">
        <div>
          <span className="text-sm font-bold text-foreground sm:text-base">{t("Personal Details")}</span>
          <div className="mt-2 h-[3px] w-full max-w-44 rounded-full bg-primary" />
        </div>
        <span className="mb-1 flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
          <Check className="h-3.5 w-3.5" />
          {t("Step: 1 / 2")}
        </span>
      </div>

      <form className="mt-4" aria-busy={busy} onSubmit={signup}>
        <fieldset disabled={busy} className="min-w-0 space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="firstName" className={labelCls}>{t("First Name")}</label>
            <input id="firstName" name="firstName" required className={inputCls} placeholder={t("Enter your first name")}  />
          </div>
          <div>
            <label htmlFor="middleName" className={labelCls}>{t("Middle Name (Optional)")}</label>
            <input id="middleName" name="middleName" className={inputCls} placeholder={t("Enter your middle name")}  />
          </div>
        </div>
        <div>
          <label htmlFor="lastName" className={labelCls}>{t("Last Name")}</label>
          <input id="lastName" name="lastName" required className={inputCls} placeholder={t("Enter your last name")}  />
        </div>
        <div>
          <label htmlFor="regEmail" className={labelCls}>{t("Email")}</label>
          <input id="regEmail" name="regEmail" required type="email" autoComplete="email" className={inputCls} placeholder={t("Enter your email")}  />
        </div>
        <div>
          <label htmlFor="regPassword" className={labelCls}>{t("Password")}</label>
          <div className="relative">
            <input
              id="regPassword" name="regPassword" required minLength={8} autoComplete="new-password"
              type={showPw ? "text" : "password"}
              className={`${inputCls} pr-12`}
              placeholder={t("Enter your password")} 
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setShowPw(!showPw)}
              aria-label="Toggle password"
              className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground"
            >
              {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </Button>
          </div>
        </div>
        <div>
          <label htmlFor="confirmPassword" className={labelCls}>{t("Confirm Password")}</label>
          <div className="relative">
            <input
              id="confirmPassword" name="confirmPassword" required minLength={8} autoComplete="new-password"
              type={showConfirm ? "text" : "password"}
              className={`${inputCls} pr-12`}
              placeholder={t("Re-enter your password")} 
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setShowConfirm(!showConfirm)}
              aria-label="Toggle confirm password"
              className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground"
            >
              {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </Button>
          </div>
        </div>
        <div>
          <label htmlFor="phone" className={labelCls}>{t("Phone Number")}</label>
          <input id="phone" name="phone" required type="tel" className={inputCls} placeholder={t("+15551234567 (Country Code Required)")}  />
        </div>
        <div>
          <label htmlFor="country" className={labelCls}>{t("Country/Region of Residence")}</label>
          <select id="country" name="country" required defaultValue="" className={inputCls}>
            <option value="" disabled>{t("Please select your country")}</option>
            {Array.from({ length: 26 * 26 }, (_, i) => String.fromCharCode(65 + Math.floor(i / 26), 65 + i % 26)).map(code => {
              const region = new Intl.DisplayNames(["en"], { type: "region" }).of(code);
              return region && region !== code ? { code, region } : null;
            }).filter((item): item is { code: string; region: string } => item !== null).sort((a, b) => a.region.localeCompare(b.region)).map(({ code, region }) => <option key={code} value={code}>{region}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="invite" className={labelCls}>{t("Invite Code (Optional)")}</label>
          <input id="invite" name="invite" inputMode="numeric" maxLength={6} className={inputCls} placeholder={t("Enter your 6-digit invite code")}  />
        </div>

        {error && <p role="alert" className="break-words text-sm text-destructive">{error}</p>}
        {notice && <p role="status" className="break-words text-sm text-foreground">{notice}</p>}
        <Button
          disabled={busy}
          aria-label={t(busy ? "Creating account…" : "Continue")}
          type="submit"
          className="min-h-12 w-full whitespace-normal rounded-full bg-primary px-4 py-3 text-sm font-bold text-primary-foreground shadow-lg transition hover:opacity-90"
        >
          {busy && <LoaderCircle aria-hidden="true" className="size-5 shrink-0 animate-spin motion-reduce:animate-none" />}
          <span role={busy ? "status" : undefined}>{t(busy ? "Creating account…" : "Continue")}</span>
        </Button>
        </fieldset>
      </form>

      <p className="mt-5 text-center text-xs text-muted-foreground">
        {t("Already a customer?")}{" "}
        <Button type="button" variant="link" disabled={busy} onClick={onBack} className="h-auto min-h-11 max-w-full whitespace-normal text-center font-semibold text-primary underline">
          {t("Sign in to your account")}
        </Button>
      </p>
    </div>
  );
}
