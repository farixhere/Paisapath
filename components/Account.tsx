"use client";
import { useEffect, useState, type FormEvent } from "react";
import { cancelReset, deleteAccount, getSession, providers, sendReset, setPassword, signIn, signOut, signUp, startOAuth } from "../lib/cloud";
import { Field, Icon, Sheet, useApp } from "./ui";

const validEmail = (e: string) => /^\S+@\S+\.\S+$/.test(e);

function Password({ label, autoComplete }: { label: string; autoComplete: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="password">
      <Field label={label}><input name="password" type={show ? "text" : "password"} autoComplete={autoComplete} /></Field>
      <button type="button" aria-label={show ? "Hide password" : "Show password"} aria-pressed={show} onClick={() => setShow(!show)}><Icon name={show ? "eyeOff" : "eye"} /></button>
    </div>
  );
}

export function AuthForm({ onDone }: { onDone: () => void }) {
  const { toast } = useApp();
  const [mode, setMode] = useState<"in" | "up" | "reset">("in"), [busy, setBusy] = useState(false), [error, setError] = useState(""), [note, setNote] = useState(""), [google, setGoogle] = useState(false);
  useEffect(() => { providers().then((p) => setGoogle(!!p.google)); }, []);
  const change = (next: typeof mode) => { setMode(next); setError(""); setNote(""); };

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const v = new FormData(e.currentTarget), email = String(v.get("email")).trim(), password = String(v.get("password"));
    if (!validEmail(email)) return setError("Enter a valid email address.");
    if (mode !== "reset" && password.length < (mode === "up" ? 8 : 6)) return setError(mode === "up" ? "Use at least 8 characters." : "Enter your password.");
    setBusy(true); setError(""); setNote("");
    try {
      if (mode === "reset") { await sendReset(email); setNote("If that account exists, a reset link is on its way. Open it on this phone."); }
      else {
        const session = mode === "in" ? await signIn(email, password) : await signUp(email, password);
        if (session) { toast("Signed in"); onDone(); }
        else { setMode("in"); setNote("Check your email, tap the confirmation link, then sign in here."); }
      }
    } catch (x) { setError((x as Error).message); }
    setBusy(false);
  }

  return (
    <div className="stack">
      {google && mode !== "reset" && <>
        <button type="button" className="btn outline" onClick={() => startOAuth("google")}>Continue with Google</button>
        <div className="or"><span>or use email</span></div>
      </>}
      {mode !== "reset" && <div className="tabs">{(["in", "up"] as const).map((m) => <button key={m} type="button" aria-pressed={mode === m} onClick={() => change(m)}>{m === "in" ? "Sign in" : "Create account"}</button>)}</div>}
      <form className="stack" onSubmit={submit} noValidate>
        <Field label="Email"><input name="email" type="email" autoComplete="email" inputMode="email" autoCapitalize="none" /></Field>
        {mode !== "reset" && <Password key={mode} label="Password" autoComplete={mode === "in" ? "current-password" : "new-password"} />}
        {error && <p role="alert" className="bad small">{error}</p>}
        {note && <p role="status" className="good small">{note}</p>}
        <button className="btn" disabled={busy}>{busy ? "Please wait…" : mode === "in" ? "Continue" : mode === "up" ? "Create my account" : "Email me a reset link"}</button>
      </form>
      {mode === "in" && <button type="button" className="link" onClick={() => change("reset")}>Forgot password?</button>}
      {mode === "reset" && <button type="button" className="link" onClick={() => change("in")}>Back to sign in</button>}
    </div>
  );
}

export function NewPassword({ onClose }: { onClose: () => void }) {
  const { toast } = useApp();
  const [error, setError] = useState("");
  const close = () => { cancelReset(); onClose(); };
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const password = String(new FormData(e.currentTarget).get("password"));
    if (password.length < 8) return setError("Use at least 8 characters.");
    try { await setPassword(password); toast("Password changed"); onClose(); }
    catch (x) { setError((x as Error).message); }
  }
  return (
    <Sheet title="Choose a new password" onClose={close}>
      <form className="stack" onSubmit={submit} noValidate>
        <Password label="New password" autoComplete="new-password" />
        {error && <p role="alert" className="bad small">{error}</p>}
        <button className="btn">Save password</button>
      </form>
    </Sheet>
  );
}

export const PRIVACY_URL = "https://github.com/farixhere/Paisapath/blob/app-android/PRIVACY.md";

export function Account() {
  const { sync, toast, ask } = useApp();
  const remove = async () => {
    if (!(await ask("Delete your account and its cloud backup for good? Records on this phone stay.", "Delete account", "DELETE"))) return;
    try { await deleteAccount(); sync.run(); toast("Account deleted"); }
    catch (e) { toast(`Couldn’t delete the account. ${(e as Error).message}`); }
  };
  if (sync.user) return (
    <section className="card pad stack">
      <div className="row"><span className="dot"><Icon name="user" /></span><span className="grow"><b className="clip">{getSession()?.user.email ?? "Signed in"}</b><small className="muted" role="status">{sync.status}</small></span></div>
      <button className="btn" onClick={() => sync.run()}>Sync now</button>
      <button className="btn ghost" onClick={async () => { await signOut(); sync.run(); toast("Signed out. Your data is still on this phone."); }}>Sign out</button>
      <button className="link bad" onClick={remove}>Delete account</button>
    </section>
  );
  return (
    <section className="card pad stack">
      <p className="muted">Optional. Sign in to back up your data and get it back on a new phone.</p>
      <AuthForm onDone={() => sync.run()} />
      <a className="link muted small center" href={PRIVACY_URL} target="_blank" rel="noreferrer">Privacy policy</a>
    </section>
  );
}
