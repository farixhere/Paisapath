"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { App as NativeApp } from "@capacitor/app";
import { Capacitor, SystemBars, SystemBarsStyle } from "@capacitor/core";
import { KEYS, loadData, parseBackup, type Data } from "../lib/data";
import { NATIVE_REDIRECT, fetchBackup, finishLink, getSession, pushBackup, resetPending } from "../lib/cloud";
import { decide, fingerprint, type Meta } from "../lib/sync";
import { budgetAlerts } from "../lib/budget";
import { notify } from "../lib/notify";
import { AppContext, type Ctx, Field, Icon, Sheet } from "./ui";
import { Home } from "./Home";
import { Pip } from "./Pip";
import { Transactions } from "./Transactions";
import { Trips } from "./Trips";
import { Insights, budgetRows } from "./Insights";
import { Settings } from "./Settings";
import { Lend } from "./Lend";
import { AuthForm, NewPassword, PRIVACY_URL } from "./Account";
import { money, localDate } from "../lib/data";

const NAV = [["home", "Home", "home"], ["transactions", "Money", "swap"], ["lend", "Lend and borrow", "lend"], ["trips", "Trips", "trips"], ["insights", "Insights", "pie"]];
type Question = { text: string; action: string; cancel: string; word?: string; done: (ok: boolean) => void };

export default function App({ start = "home" }: { start?: string }) {
  const [data, setData] = useState<Data | null>(null);
  const [route, setRoute] = useState(start);
  const [note, setNote] = useState(""), [warnings, setWarnings] = useState<string[]>([]);
  const [question, setQuestion] = useState<Question | null>(null), [typed, setTyped] = useState("");
  const current = useRef<Data | null>(null);
  const [user, setUser] = useState(""), [status, setStatus] = useState(""), [confetti, setConfetti] = useState(0);
  const syncing = useRef(false);
  const [signingIn, setSigningIn] = useState(false), [newPassword, setNewPassword] = useState(false);

  // localStorage and the URL hash only exist in the browser, so they are read after the first render.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    try {
      const loaded = loadData(localStorage);
      current.current = loaded.data; setData(loaded.data); setWarnings(loaded.warnings);
    } catch { setWarnings(["Couldn’t open your saved data. Nothing has been changed. Close the app and try again."]); }
    const read = () => { setRoute(location.hash.slice(1) || start); window.scrollTo(0, 0); };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [start]);
  /* eslint-enable react-hooks/set-state-in-effect */

  // Android back button: close an open dialog, then go back a screen, then leave the app.
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const handle = NativeApp.addListener("backButton", () => {
      const close = [...document.querySelectorAll<HTMLButtonElement>("dialog[open] [data-close]")].pop();
      if (close) close.click();
      else if (document.querySelector<HTMLButtonElement>("[data-back]")) document.querySelector<HTMLButtonElement>("[data-back]")!.click();
      else if (location.hash && location.hash !== "#home") history.back();
      else NativeApp.exitApp();
    });
    return () => { handle.then((h) => h.remove()); };
  }, []);

  useEffect(() => { if (data) document.documentElement.dataset.theme = data.settings.theme; }, [data]);
  // Light status bar icons over the green headers, otherwise follow the theme.
  useEffect(() => {
    if (!Capacitor.isNativePlatform() || !data) return;
    const green = (!data.settings.onboarded && !signingIn) || /^(home|lend|trips|insights)/.test(route);
    SystemBars.setStyle({ style: green ? SystemBarsStyle.Dark : data.settings.theme === "dark" ? SystemBarsStyle.Dark : data.settings.theme === "light" ? SystemBarsStyle.Light : SystemBarsStyle.Default }).catch(() => {});
  }, [data, route, signingIn]);
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(""), Math.max(3500, note.length * 70)); return () => clearTimeout(t); }, [note]);

  // Only the parts that changed are written, and only after a user action.
  const update = useCallback((patch: Partial<Data>) => {
    if (!current.current) return false;
    try {
      for (const key of Object.keys(patch) as (keyof Data)[]) localStorage.setItem(KEYS[key], JSON.stringify(patch[key]));
      current.current = { ...current.current, ...patch };
      setData(current.current);
      return true;
    } catch { setNote("Couldn’t save. Your phone’s storage may be full."); return false; }
  }, []);
  const askRef = useRef<Ctx["ask"] | null>(null);
  const sync = useCallback(async () => {
    const session = getSession();
    setUser(session?.user.id ?? "");
    if (!session || !current.current || syncing.current) return;
    syncing.current = true;
    setStatus("Syncing…");
    try {
      const id = session.user.id;
      // Theme and welcome screen belong to the phone, so only records and the name travel.
      const pack = (d: Data) => ({ transactions: d.transactions, trips: d.trips, loans: d.loans, budgets: d.budgets });
      const local = pack(current.current), hash = fingerprint(local);
      const empty = !local.transactions.length && !local.trips.length && !local.loans.length && !local.budgets.monthly && !Object.keys(local.budgets.categories).length;
      const meta = JSON.parse(localStorage.getItem("paisapath-sync") ?? "null") as Meta | null;
      const row = await fetchBackup();
      const cloud = row ? pack({ ...current.current, loans: [], trips: [], transactions: [], budgets: { monthly: 0, categories: {} }, ...parseBackup(JSON.stringify(row.data)) }) : null;
      let action = decide({ user: id, meta, hash, empty, remote: row && cloud ? { stamp: row.updated_at, hash: fingerprint(cloud) } : null });
      if (action === "ask") {
        const useCloud = await askRef.current!(row ? "Your cloud backup and this phone have different records. Which should win?" : "This phone holds another account’s records. Copy them into this account?", row ? "Use cloud copy" : "Copy them", undefined, row ? "Keep this phone’s" : "Don’t copy");
        action = row ? (useCloud ? "pull" : "push") : useCloud ? "push" : "none";
      }
      // Anything typed while waiting on the network is synced on the next round.
      if (fingerprint(pack(current.current)) !== hash) { setStatus("Waiting to sync"); return; }
      const remember = (stamp: string, h: string) => localStorage.setItem("paisapath-sync", JSON.stringify({ user: id, stamp, hash: h }));
      if (action === "pull" && row && cloud) {
        if (!empty) localStorage.setItem(`paisapath-recovery-${Date.now()}`, JSON.stringify(local));
        if (!update(cloud)) return;
        remember(row.updated_at, fingerprint(cloud));
      } else if (action === "push") {
        const stamp = await pushBackup(local, row?.updated_at ?? null);
        if (!stamp) { setStatus("The cloud copy changed. Tap Sync now."); return; }
        remember(stamp, hash);
      } else if (row && cloud && fingerprint(cloud) === hash) remember(row.updated_at, hash);
      setStatus(`Synced at ${new Date().toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}`);
    } catch (e) {
      setStatus((e as Error).message);
      setUser(getSession()?.user.id ?? "");
    } finally { syncing.current = false; }
  }, [update]);

  const ready = !!data;
  const finishWelcome = useCallback(() => {
    const s = current.current?.settings;
    if (s && !s.onboarded) update({ settings: { ...s, onboarded: true } });
    sync();
  }, [update, sync]);
  // Finish a Google sign-in or an email link, then sync.
  useEffect(() => {
    if (!ready) return;
    const done = (url: string) => finishLink(url).then((session) => {
      if (!session) return sync();
      if (resetPending()) setNewPassword(true);
      finishWelcome();
    }).catch((e) => setNote((e as Error).message));
    if (!Capacitor.isNativePlatform()) {
      const url = location.href;
      if (/[?#&](code|error|error_code)=/.test(url)) history.replaceState(null, "", location.pathname + (location.hash.includes("error") ? "" : location.hash));
      done(url);
      return;
    }
    NativeApp.getLaunchUrl().then((l) => done(l?.url?.startsWith(NATIVE_REDIRECT) ? l.url : NATIVE_REDIRECT));
    const handle = NativeApp.addListener("appUrlOpen", (e) => { if (e.url.startsWith(NATIVE_REDIRECT)) done(e.url); });
    return () => { handle.then((h) => h.remove()); };
  }, [ready, sync, finishWelcome]);
  // Back up a few seconds after any change.
  useEffect(() => {
    if (!user || !data) return;
    const t = setTimeout(sync, 3000);
    return () => clearTimeout(t);
  }, [data?.transactions, data?.trips, data?.loans, data?.budgets, user, sync]); // eslint-disable-line react-hooks/exhaustive-deps

  // Tell the person once when spending reaches 80% of a limit, and once when it goes over.
  useEffect(() => {
    if (!data || data.settings.alerts === false) return;
    const month = localDate().slice(0, 7);
    let seen: string[] = [];
    try { seen = JSON.parse(localStorage.getItem("paisapath-alerted") ?? "[]"); } catch { /* start over */ }
    const { keys, fresh } = budgetAlerts(budgetRows(data, month), month, seen);
    try { localStorage.setItem("paisapath-alerted", JSON.stringify(keys)); } catch { return; }
    if (!fresh.length) return;
    const text = fresh.map((r) => (r.spent > r.limit ? `${r.name}: ${money(r.spent - r.limit)} over` : `${r.name}: ${Math.floor((r.spent / r.limit) * 100)}% used`)).join(", ");
    const over = fresh.some((r) => r.spent > r.limit);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTimeout(() => setNote(`${over ? "Over budget" : "Budget check"}. ${text}`), 1500); // after "saved" has had its say
    notify(over ? "You’re over budget" : "Close to your limit", text);
  }, [data?.transactions, data?.budgets, data?.settings.alerts]); // eslint-disable-line react-hooks/exhaustive-deps

  const ask = useCallback((text: string, action = "Confirm", word?: string, cancel = "Cancel") => new Promise<boolean>((done) => { setTyped(""); setQuestion({ text, action, word, cancel, done }); }), []);
  useEffect(() => { askRef.current = ask; }, [ask]);
  const go = useCallback((path: string) => { location.hash = path; }, []);
  const answer = (ok: boolean) => { question?.done(ok); setQuestion(null); };

  if (!data) return <main className="splash"><Pip mood={warnings[0] ? "thinking" : "neutral"} /><p>{warnings[0] ?? "Loading…"}</p></main>;
  const [page, id] = route.split("/");
  return (
    <AppContext.Provider value={{ data, update, toast: setNote, ask, go, party: () => setConfetti(Date.now()), sync: { user, status, run: sync } }}>
      {!data.settings.onboarded && signingIn ? (
        <main className="auth">
          <button className="round" aria-label="Back" data-back onClick={() => setSigningIn(false)}><Icon name="back" /></button>
          <div className="auth-head"><Pip mood="happy" /><h1>Welcome to PaisaPath</h1><p className="muted">Sign in to keep your records safe.</p></div>
          <AuthForm onDone={finishWelcome} onGuest={finishWelcome} />
          <a className="link muted small center" href={PRIVACY_URL} target="_blank" rel="noreferrer">Privacy policy</a>
        </main>
      ) : !data.settings.onboarded ? (
        <main className="welcome">
          <h1>Your money,<br />on the right path.</h1>
          <div className="art" aria-hidden="true"><i /><i /><div><img src="/icon.svg" alt="" width={44} height={44} /><span>PaisaPath</span></div></div>
          <Pip mood="neutral" size="lg" />
          <p>Spending, trips and who owes you. Works offline.</p>
          <button className="start-btn" onClick={() => (getSession() ? finishWelcome() : setSigningIn(true))}><span>Get started</span><i><Icon name="next" /></i></button>
        </main>
      ) : (<>
        <nav aria-label="Main"><strong><img src="/icon.svg" alt="" width={32} height={32} />PaisaPath</strong>
          {NAV.map(([key, label, icon]) => <a key={key} href={`#${key}`} aria-label={label} aria-current={page === key ? "page" : undefined}><Icon name={icon} /><span>{label}</span></a>)}
        </nav>
        <main className="page" key={route}>
          {warnings.map((w) => <p key={w} role="alert" className="alert">{w}</p>)}
          {page === "transactions" ? <Transactions /> : page === "trips" ? <Trips id={id} /> : page === "lend" ? <Lend /> : page === "insights" ? <Insights /> : page === "settings" ? <Settings view={id} /> : <Home />}
        </main>
      </>)}
      {newPassword && <NewPassword onClose={() => setNewPassword(false)} />}
      {question && (
        <Sheet title="Please confirm" onClose={() => answer(false)}>
          <p>{question.text}</p>
          {question.word && <Field label={`Type ${question.word} to confirm`}><input value={typed} onChange={(e) => setTyped(e.target.value)} autoCapitalize="characters" /></Field>}
          <div className="row"><button className="btn ghost" onClick={() => answer(false)}>{question.cancel}</button><button className="btn danger" disabled={!!question.word && typed !== question.word} onClick={() => answer(true)}>{question.action}</button></div>
        </Sheet>
      )}
      {confetti > 0 && <div key={`cheer${confetti}`} className="cheer" aria-hidden="true"><Pip mood="celebrating" size="lg" still /></div>}
      {confetti > 0 && <div key={confetti} className="confetti" aria-hidden="true">{Array.from({ length: 24 }, (_, i) => <i key={i} style={{ left: `${(i * 41) % 100}%`, animationDelay: `${(i % 6) * 0.08}s` }} />)}</div>}
      <div className="toast" role="status">{note && <><Icon name={/couldn|failed|can’t|changed\. Tap|wrong|invalid|expired|didn’t/i.test(note) ? "bell" : "check"} />{note}</>}</div>
    </AppContext.Provider>
  );
}
