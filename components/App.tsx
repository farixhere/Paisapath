"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { App as NativeApp } from "@capacitor/app";
import { Capacitor, SystemBars, SystemBarsStyle } from "@capacitor/core";
import { KEYS, loadData, type Data } from "../lib/data";
import { AppContext, Field, Icon, Sheet } from "./ui";
import { Home } from "./Home";
import { Transactions } from "./Transactions";
import { Trips } from "./Trips";
import { Insights } from "./Insights";
import { Settings } from "./Settings";

const NAV = [["home", "Home", "home"], ["transactions", "Money", "swap"], ["trips", "Trips", "trips"], ["insights", "Insights", "pie"], ["settings", "Settings", "grid"]];
type Question = { text: string; action: string; word?: string; done: (ok: boolean) => void };

export default function App({ start = "home" }: { start?: string }) {
  const [data, setData] = useState<Data | null>(null);
  const [route, setRoute] = useState(start);
  const [note, setNote] = useState(""), [warnings, setWarnings] = useState<string[]>([]);
  const [question, setQuestion] = useState<Question | null>(null), [typed, setTyped] = useState("");
  const current = useRef<Data | null>(null);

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
      else if (location.hash && location.hash !== "#home") history.back();
      else NativeApp.exitApp();
    });
    return () => { handle.then((h) => h.remove()); };
  }, []);

  useEffect(() => { if (data) document.documentElement.dataset.theme = data.settings.theme; }, [data]);
  // Light status bar icons over the green headers, otherwise follow the theme.
  useEffect(() => {
    if (!Capacitor.isNativePlatform() || !data) return;
    const green = !data.settings.onboarded || /^(home|trips|insights)/.test(route);
    SystemBars.setStyle({ style: green ? SystemBarsStyle.Dark : data.settings.theme === "dark" ? SystemBarsStyle.Dark : data.settings.theme === "light" ? SystemBarsStyle.Light : SystemBarsStyle.Default }).catch(() => {});
  }, [data, route]);
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(""), 3500); return () => clearTimeout(t); }, [note]);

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
  const ask = useCallback((text: string, action = "Confirm", word?: string) => new Promise<boolean>((done) => { setTyped(""); setQuestion({ text, action, word, done }); }), []);
  const go = useCallback((path: string) => { location.hash = path; }, []);
  const answer = (ok: boolean) => { question?.done(ok); setQuestion(null); };

  if (!data) return <main className="splash"><img src="/icon.svg" alt="" width={72} height={72} /><p>{warnings[0] ?? "Loading…"}</p></main>;
  const [page, id] = route.split("/");
  return (
    <AppContext.Provider value={{ data, update, toast: setNote, ask, go }}>
      {!data.settings.onboarded ? (
        <main className="welcome">
          <h1>Your money,<br />on the right path.</h1>
          <div className="art" aria-hidden="true"><i /><i /><div><img src="/icon.svg" alt="" width={44} height={44} /><b>₹</b><span>PaisaPath</span></div></div>
          <p>Track spending and trips. Works offline.</p>
          <button className="start-btn" onClick={() => update({ settings: { ...data.settings, onboarded: true } })}><span>Get started</span><i><Icon name="next" /></i></button>
        </main>
      ) : (<>
        <nav aria-label="Main"><strong><img src="/icon.svg" alt="" width={32} height={32} />PaisaPath</strong>
          {NAV.map(([key, label, icon]) => <a key={key} href={`#${key}`} aria-label={label} aria-current={page === key ? "page" : undefined}><Icon name={icon} /><span>{label}</span></a>)}
        </nav>
        <main className="page" key={route}>
          {warnings.map((w) => <p key={w} role="alert" className="alert">{w}</p>)}
          {page === "transactions" ? <Transactions /> : page === "trips" ? <Trips id={id} /> : page === "insights" ? <Insights /> : page === "settings" ? <Settings /> : <Home />}
        </main>
      </>)}
      {question && (
        <Sheet title="Please confirm" onClose={() => answer(false)}>
          <p>{question.text}</p>
          {question.word && <Field label={`Type ${question.word} to confirm`}><input value={typed} onChange={(e) => setTyped(e.target.value)} autoCapitalize="characters" /></Field>}
          <div className="row"><button className="btn ghost" onClick={() => answer(false)}>Cancel</button><button className="btn danger" disabled={!!question.word && typed !== question.word} onClick={() => answer(true)}>{question.action}</button></div>
        </Sheet>
      )}
      <div className="toast" role="status">{note}</div>
    </AppContext.Provider>
  );
}
