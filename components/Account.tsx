"use client";
import { useEffect, useState, type FormEvent } from "react";
import { cancelReset, deleteAccount, getSession, providers, resendConfirmation, sendReset, setPassword, signIn, signOut, signUp, startOAuth } from "../lib/cloud";
import { Icon, Sheet, useApp } from "./ui";

const validEmail = (e: string) => /^\S+@\S+\.\S+$/.test(e);

function Password({ label = "Password", autoComplete }: { label?: string; autoComplete: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="field-icon">
      <Icon name="lock" /><input name="password" type={show ? "text" : "password"} aria-label={label} placeholder={label} autoComplete={autoComplete} />
      <button type="button" aria-label={show ? "Hide password" : "Show password"} aria-pressed={show} onClick={() => setShow(!show)}><Icon name={show ? "eyeOff" : "eye"} /></button>
    </div>
  );
}

// Sign-in choices as icons. The email form opens only when asked for, to keep the screen quiet.
export function AuthForm({ onDone, onGuest }: { onDone: () => void; onGuest?: () => void }) {
  const { toast } = useApp();
  const [mode, setMode] = useState<"in" | "up" | "reset">("in"), [busy, setBusy] = useState(false), [error, setError] = useState(""), [note, setNote] = useState("");
  const [unconfirmed, setUnconfirmed] = useState("");
  const [google, setGoogle] = useState<boolean | null>(null), [email, setEmail] = useState(false);
  useEffect(() => { providers().then((p) => setGoogle(!!p.google)).catch(() => {}); }, []);
  const change = (next: typeof mode) => { setMode(next); setError(""); setNote(""); setUnconfirmed(""); };
  function useGoogle() {
    if (google === false) { setError("Google sign-in isn’t switched on yet. Use email for now."); return; }
    setError(""); startOAuth("google");
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const v = new FormData(e.currentTarget), address = String(v.get("email")).trim(), password = String(v.get("password"));
    if (!validEmail(address)) return setError("Enter a valid email address.");
    if (mode !== "reset" && password.length < (mode === "up" ? 8 : 6)) return setError(mode === "up" ? "Use at least 8 characters." : "Enter your password.");
    setBusy(true); setError(""); setNote(""); setUnconfirmed("");
    try {
      if (mode === "reset") { await sendReset(address); setNote("If that account exists, a reset link is on its way. Open it on this phone."); }
      else {
        const session = mode === "in" ? await signIn(address, password) : await signUp(address, password);
        if (session) { toast("Signed in"); onDone(); }
        else { setMode("in"); setUnconfirmed(address); setNote("Check your email and spam folder, and tap the link within 5 minutes to sign in automatically. Nothing there? You may already have an account: try Google or “Forgot password”."); }
      }
    } catch (x) {
      setError((x as Error).message);
      if ((x as { code?: string }).code === "email_not_confirmed") setUnconfirmed(address);
    }
    setBusy(false);
  }

  async function resend() {
    setBusy(true); setError(""); setNote("");
    try { await resendConfirmation(unconfirmed); setNote("If that account still needs confirming, a new email is on its way. Check spam too."); }
    catch (x) { setError((x as Error).message); }
    setBusy(false);
  }

  return (
    <div className="stack">
      <div className="providers">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <button type="button" aria-label="Sign in with Google" onClick={useGoogle}><i><img src="/google.svg" alt="" width={24} height={24} /></i>Google</button>
        <button type="button" aria-label="Sign in with email" aria-expanded={email} onClick={() => { setEmail(!email); change("in"); }}><i><Icon name="mail" /></i>Email</button>
        {onGuest && <button type="button" aria-label="Use without an account" onClick={onGuest}><i><Icon name="user" /></i>Guest</button>}
      </div>
      {!email && error && <p role="alert" className="bad small center">{error}</p>}
      {email && <form className="stack reveal" onSubmit={submit} noValidate>
        <div className="field-icon"><Icon name="mail" /><input name="email" type="email" aria-label="Email" placeholder="Email" autoComplete="email" inputMode="email" autoCapitalize="none" /></div>
        {mode !== "reset" && <Password key={mode} autoComplete={mode === "in" ? "current-password" : "new-password"} />}
        {error && <p role="alert" className="bad small">{error}</p>}
        {note && <p role="status" className="good small">{note}</p>}
        <button className="btn" disabled={busy}>{busy ? "Please wait…" : mode === "in" ? "Sign in" : mode === "up" ? "Create account" : "Email me a reset link"}</button>
        {unconfirmed && <button type="button" className="link" disabled={busy} onClick={resend}>Resend confirmation email</button>}
        <div className="row between">
          {mode === "in" ? <><button type="button" className="link" onClick={() => change("up")}>Create account</button><button type="button" className="link muted" onClick={() => change("reset")}>Forgot password?</button></>
            : <button type="button" className="link" onClick={() => change("in")}>Back to sign in</button>}
        </div>
      </form>}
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
  const [changing, setChanging] = useState(false);
  const remove = async () => {
    if (!(await ask("Delete your account and its cloud backup for good? Records on this phone stay.", "Delete account", "DELETE"))) return;
    try { await deleteAccount(); sync.run(); toast("Account deleted"); }
    catch (e) { toast(`Couldn’t delete the account. ${(e as Error).message}`); }
  };
  if (sync.user) return (
    <section className="stack">
      <div className="row"><span className="dot"><Icon name="user" /></span><span className="grow"><b className="clip">{getSession()?.user.email ?? "Signed in"}</b><small className="muted" role="status">{sync.status}</small></span></div>
      <button className="btn" onClick={() => sync.run()}>Sync now</button>
      <button className="btn ghost" onClick={() => setChanging(true)}>Change password</button>
      {changing && <NewPassword onClose={() => setChanging(false)} />}
      <button className="btn ghost" onClick={async () => { await signOut(); sync.run(); toast("Signed out. Your data is still on this phone."); }}>Sign out</button>
      <button className="link bad" onClick={remove}>Delete account</button>
    </section>
  );
  return (
    <section className="stack">
      <p className="muted center">Sign in to back up your records and get them on a new phone.</p>
      <AuthForm onDone={() => sync.run()} />
      <a className="link muted small center" href={PRIVACY_URL} target="_blank" rel="noreferrer">Privacy policy</a>
    </section>
  );
}
