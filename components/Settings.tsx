"use client";
/* eslint-disable @next/next/no-img-element */
import { useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { emptyData, localDate, makeBackup, money, parseBackup, txCsv, tripCsv, type Settings as Prefs } from "../lib/data";
import { saveFile } from "../lib/files";
import { allowAlerts } from "../lib/notify";
import { getSession } from "../lib/cloud";
import { Field, Icon, Sheet, useApp } from "./ui";
import { Account, PRIVACY_URL } from "./Account";
import { BudgetForm } from "./Insights";
import { ReminderEditor } from "./Nudge";

const recovery = () => Object.fromEntries(Object.keys(localStorage).filter((k) => k.includes("-recovery-")).map((k) => [k, localStorage.getItem(k)!]));
const version = process.env.NEXT_PUBLIC_VERSION || "dev";

function Row({ icon, title, value, onClick, danger, disabled }: { icon: string; title: string; value?: ReactNode; onClick: () => void; danger?: boolean; disabled?: boolean }) {
  return (
    <button type="button" className={`setting${danger ? " bad" : ""}`} onClick={onClick} disabled={disabled}>
      <i><Icon name={icon} /></i><span className="grow">{title}{value !== undefined && <small>{value}</small>}</span><Icon name="chevron" />
    </button>
  );
}
const Group = ({ title, children }: { title: string; children: ReactNode }) => <><h3>{title}</h3><section className="card group">{children}</section></>;
const Link = ({ icon, title, value, href }: { icon: string; title: string; value: string; href: string }) => (
  <a className="setting" href={href} target="_blank" rel="noreferrer"><i><Icon name={icon} /></i><span className="grow">{title}<small>{value}</small></span><Icon name="chevron" /></a>
);
const Back = ({ to, title }: { to: string; title: string }) => {
  const { go } = useApp();
  return <div className="row"><button className="round" aria-label="Back" onClick={() => go(to)}><Icon name="back" /></button><h1>{title}</h1></div>;
};

function About() {
  return (<>
    <Back to="settings" title="About" />
    <section className="about">
      <img src="/icon.svg" alt="" width={84} height={84} />
      <h2>PaisaPath</h2>
      <p className="muted">Your money, on the right path.</p>
      <span className="tag">Version {version}</span>
    </section>
    <p className="muted center small">Track spending, run trip collections and remember who owes whom. Works offline. It records money; it never holds or moves it.</p>
    <Group title="Developer">
      <Link icon="code" title="Designed and built by Faris" value="github.com/farixhere" href="https://github.com/farixhere" />
      <Link icon="feedback" title="Send feedback" value="farisdomain@gmail.com" href="mailto:farisdomain@gmail.com?subject=PaisaPath%20feedback" />
    </Group>
    <Group title="Legal">
      <Link icon="shield" title="Privacy policy" value="What is stored and where" href={PRIVACY_URL} />
      <Link icon="info" title="Open-source credits" value="Next.js, React, Capacitor, Lucide icons" href="https://github.com/farixhere/Paisapath/blob/app-android/CREDITS.md" />
    </Group>
  </>);
}

export function Settings({ view }: { view?: string }) {
  const { data, update, ask, toast, go, sync } = useApp();
  const input = useRef<HTMLInputElement>(null);
  const [sheet, setSheet] = useState<"profile" | "budget" | "reminder" | null>(null);
  const set = (patch: Partial<Prefs>) => update({ settings: { ...data.settings, ...patch } });
  const save = (name: string, text: string, type: string) => saveFile(name, text, type).catch(() => toast("Export failed"));
  async function restore(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const next = parseBackup(await file.text());
      const parts = [next.transactions && `${next.transactions.length} transactions`, next.trips && `${next.trips.length} trips`, next.loans && `${next.loans.length} lend/borrow entries`].filter(Boolean).join(", ");
      if (!(await ask(`Restore ${parts}? This replaces the current ones. Back up first if you want to keep them.`, "Restore"))) return;
      if (update(next)) toast("Backup restored");
    } catch (error) { toast(error instanceof Error ? error.message : "Couldn’t restore that file."); }
  }
  async function clear() {
    if (!(await ask("Erase every transaction, trip, loan and budget on this device? You will be signed out; a cloud backup, if you have one, stays.", "Erase everything", "DELETE"))) return;
    Object.keys(localStorage).filter((k) => k.startsWith("paisapath-")).forEach((k) => localStorage.removeItem(k));
    update({ ...emptyData(), settings: { ...data.settings, name: "" } });
    sync.run();
    toast("All data erased");
  }
  async function toggleAlerts() {
    const on = data.settings.alerts === false;
    set({ alerts: on ? undefined : false });
    if (on) await allowAlerts();
  }
  if (view === "about") return <About />;
  const { name, theme, alerts, reminder } = data.settings;
  const email = sync.user ? getSession()?.user.email : "";
  return (<>
    <Back to="home" title="Settings" />
    <button type="button" className="card profile" onClick={() => setSheet("profile")}>
      <span className="dot avatar">{name ? name.slice(0, 1).toUpperCase() : <Icon name="user" />}</span>
      <span className="grow"><b className="clip">{name || "Add your name"}</b><small className="muted clip">{email || "Sign in to back up your data"}</small></span>
      <Icon name="chevron" />
    </button>

    <Group title="Money">
      <Row icon="limit" title="Monthly limit" value={data.budgets.monthly ? money(data.budgets.monthly) : "Not set"} onClick={() => setSheet("budget")} />
      <label className="setting"><i><Icon name="alert" /></i><span className="grow">Budget alerts<small>Notify at 80% and when over</small></span><input type="checkbox" role="switch" checked={alerts !== false} onChange={toggleAlerts} /></label>
      <Row icon="whatsapp" title="Reminder message" value={reminder ? "Your wording" : "Original wording"} onClick={() => setSheet("reminder")} />
    </Group>

    <Group title="Appearance">
      <div className="setting"><i><Icon name="palette" /></i><span className="grow">Theme</span>
        <div className="tabs mini" role="group" aria-label="Theme">{(["system", "light", "dark"] as const).map((t) => <button key={t} type="button" aria-pressed={theme === t} onClick={() => set({ theme: t })}>{t === "system" ? "Auto" : t === "light" ? "Light" : "Dark"}</button>)}</div>
      </div>
    </Group>

    <Group title="Your data">
      <Row icon="backup" title="Back up all data" onClick={() => save(`paisapath-backup-${localDate()}.json`, makeBackup(data, recovery()), "application/json")} />
      <Row icon="restore" title="Restore from file" onClick={() => input.current?.click()} />
      <Row icon="sheet" title="Export transactions (CSV)" onClick={() => save("paisapath-transactions.csv", txCsv(data.transactions), "text/csv")} />
      <Row icon="trips" title="Export all trips (CSV)" disabled={!data.trips.length} onClick={() => save("paisapath-trips.csv", data.trips.map((t) => tripCsv(t).slice(1)).join("\r\n\r\n"), "text/csv")} />
      <Row icon="trash" title="Clear application data" danger onClick={clear} />
      <input ref={input} type="file" accept=".json,.txt,application/json,text/plain" hidden onChange={restore} />
    </Group>

    <Group title="More"><Row icon="info" title="About PaisaPath" value={`Version ${version}`} onClick={() => go("settings/about")} /></Group>

    {sheet === "profile" && <Sheet title="Profile" onClose={() => setSheet(null)}>
      <div className="stack"><Field label="Your name"><input maxLength={30} value={name} onChange={(e) => set({ name: e.target.value })} /></Field><Account /></div>
    </Sheet>}
    {sheet === "budget" && <BudgetForm onClose={() => setSheet(null)} />}
    {sheet === "reminder" && <ReminderEditor onClose={() => setSheet(null)} />}
  </>);
}
