"use client";
import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

const LABEL = { up: "Create your free account", in: "Log in", forgot: "Send reset link", reset: "Save new password" };

export default function Welcome() {
  const [mode, setMode] = useState<keyof typeof LABEL>("up");
  const [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => { if (new URLSearchParams(location.search).has("reset")) setMode("reset"); }, []);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase) return;
    const f = new FormData(e.currentTarget), email = String(f.get("email")), password = String(f.get("password"));
    setBusy(true); setMsg("");
    let problem = "", note = "";
    if (mode === "up") {
      const r = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: location.origin } });
      problem = r.error?.message ?? "";
      if (r.data.session) location.assign("/"); else note = "Check your email to confirm your account.";
    } else if (mode === "forgot") {
      const r = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/welcome?reset=1` });
      problem = r.error?.message ?? ""; note = "If that email has an account, a reset link is on its way.";
    } else {
      const r = mode === "in" ? await supabase.auth.signInWithPassword({ email, password }) : await supabase.auth.updateUser({ password });
      problem = r.error?.message ?? "";
      if (!r.error) location.assign("/");
    }
    setMsg(problem || note); setBusy(false);
  }
  const go = (next: keyof typeof LABEL) => { setMode(next); setMsg(""); };

  return (<>
    <h1 className="text-4xl">Money made simple.</h1>
    <p className="text-muted">See what you have, where it goes, and who owes what, without the finance-speak.</p>
    <section className="rounded-3xl bg-forest p-6 text-white">
      <p>Example of a month at a glance</p>
      <p className="num text-4xl font-bold">₹18,420</p>
      <p>Received ₹32,000. Spent ₹13,580.</p>
    </section>
    {!supabase ? (<>
      <p className="card p-4">Accounts aren’t set up yet. Records are saved in this browser only.</p>
      <Link href="/" className="btn block text-center">Continue</Link>
    </>) : (
      <form key={mode} onSubmit={submit} className="space-y-3">
        {mode !== "reset" && <label className="block">Email<input name="email" type="email" required autoComplete="email" className="field" /></label>}
        {mode !== "forgot" && <label className="block">{mode === "reset" ? "New password" : "Password"}<input name="password" type="password" required minLength={8} autoComplete={mode === "in" ? "current-password" : "new-password"} className="field" /></label>}
        <button className="btn" disabled={busy}>{LABEL[mode]}</button>
        <p role="status">{msg}</p>
        <button type="button" className="w-full underline" onClick={() => go(mode === "up" ? "in" : "up")}>{mode === "up" ? "I already have an account" : "Create a new account"}</button>
        {mode === "in" && <button type="button" className="w-full underline" onClick={() => go("forgot")}>Forgot password?</button>}
      </form>
    )}
  </>);
}
