"use client";
import { useEffect, useState, type FormEvent } from "react";
import { getSession, providers, signIn, signOut, signUp, startOAuth } from "../lib/cloud";
import { Field, Icon, useApp } from "./ui";

export function Account() {
  const { sync, toast } = useApp();
  const [mode, setMode] = useState<"in" | "up">("in"), [busy, setBusy] = useState(false), [error, setError] = useState(""), [google, setGoogle] = useState(false);
  const user = sync.user;
  useEffect(() => { if (!user) providers().then((p) => setGoogle(!!p.google)); }, [user]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const v = new FormData(e.currentTarget), email = String(v.get("email")).trim(), password = String(v.get("password"));
    if (!/^\S+@\S+\.\S+$/.test(email) || password.length < 6) return setError("Enter your email and a password of 6 or more characters.");
    setBusy(true); setError("");
    try {
      const session = mode === "in" ? await signIn(email, password) : await signUp(email, password);
      if (session) { toast("Signed in"); await sync.run(); }
      else { setMode("in"); setError("Check your email, tap the confirmation link, then sign in here."); }
    } catch (x) { setError((x as Error).message); }
    setBusy(false);
  }

  if (user) return (
    <section className="card pad stack">
      <div className="row"><span className="dot"><Icon name="user" /></span><span className="grow"><b className="clip">{getSession()?.user.email ?? "Signed in"}</b><small className="muted" role="status">{sync.status}</small></span></div>
      <button className="btn" onClick={() => sync.run()}>Sync now</button>
      <button className="btn ghost" onClick={async () => { await signOut(); sync.run(); toast("Signed out. Your data is still on this phone."); }}>Sign out</button>
    </section>
  );
  return (
    <section className="card pad stack">
      <p className="muted">Optional. Sign in to back up your data and get it back on a new phone.</p>
      {google && <button className="btn ghost" onClick={() => startOAuth("google")}>Continue with Google</button>}
      <form className="stack" onSubmit={submit} noValidate>
        <Field label="Email"><input name="email" type="email" autoComplete="email" /></Field>
        <Field label="Password"><input name="password" type="password" autoComplete={mode === "in" ? "current-password" : "new-password"} /></Field>
        {error && <p role="alert" className="bad small">{error}</p>}
        <button className="btn" disabled={busy}>{busy ? "Please wait…" : mode === "in" ? "Sign in" : "Create account"}</button>
      </form>
      <button className="link" onClick={() => { setMode(mode === "in" ? "up" : "in"); setError(""); }}>{mode === "in" ? "New here? Create an account" : "Have an account? Sign in"}</button>
    </section>
  );
}
