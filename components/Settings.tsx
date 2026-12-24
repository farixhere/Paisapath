"use client";
import { useRef, type ChangeEvent } from "react";
import { emptyData, localDate, makeBackup, parseBackup, txCsv, tripCsv, type Settings as Prefs } from "../lib/data";
import { saveFile } from "../lib/files";
import { Field, Icon, useApp } from "./ui";

const recovery = () => Object.fromEntries(Object.keys(localStorage).filter((k) => k.includes("-recovery-")).map((k) => [k, localStorage.getItem(k)!]));

export function Settings() {
  const { data, update, ask, toast } = useApp();
  const input = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<Prefs>) => update({ settings: { ...data.settings, ...patch } });
  const save = (name: string, text: string, type: string) => saveFile(name, text, type).catch(() => toast("Export failed"));
  async function restore(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const next = parseBackup(await file.text());
      const parts = [next.transactions && `${next.transactions.length} transactions`, next.trips && `${next.trips.length} trips`].filter(Boolean).join(" and ");
      if (!(await ask(`Restore ${parts}? This replaces the current ones. Back up first if you want to keep them.`, "Restore"))) return;
      if (update(next)) toast("Backup restored");
    } catch (error) { toast(error instanceof Error ? error.message : "Couldn’t restore that file."); }
  }
  async function clear() {
    if (!(await ask("Erase every transaction, trip and budget on this device? This cannot be undone.", "Erase everything", "DELETE"))) return;
    Object.keys(localStorage).filter((k) => k.startsWith("paisapath-")).forEach((k) => localStorage.removeItem(k));
    update({ ...emptyData(), settings: { ...data.settings, name: "" } });
    toast("All data erased");
  }
  return (<>
    <h1>Settings</h1>
    <h3>Profile</h3>
    <section className="card pad stack">
      <Field label="Your name"><input maxLength={30} value={data.settings.name} onChange={(e) => set({ name: e.target.value })} /></Field>
      <Field label="Theme"><select value={data.settings.theme} onChange={(e) => set({ theme: e.target.value as Prefs["theme"] })}><option value="system">Match device</option><option value="light">Light</option><option value="dark">Dark</option></select></Field>
      <div className="row between"><span className="muted">Currency</span><b>₹ INR</b></div>
    </section>
    <h3>Your data</h3>
    <section className="card menu">
      <button onClick={() => save(`paisapath-backup-${localDate()}.json`, makeBackup(data, recovery()), "application/json")}><Icon name="up" />Back up all data</button>
      <button onClick={() => input.current?.click()}><Icon name="down" />Restore from file</button>
      <button onClick={() => save("paisapath-transactions.csv", txCsv(data.transactions), "text/csv")}><Icon name="swap" />Export transactions (CSV)</button>
      <button disabled={!data.trips.length} onClick={() => save("paisapath-trips.csv", data.trips.map((t) => tripCsv(t).slice(1)).join("\r\n\r\n"), "text/csv")}><Icon name="trips" />Export all trips (CSV)</button>
      <input ref={input} type="file" accept=".json,.txt,application/json,text/plain" hidden onChange={restore} />
    </section>
    <p className="muted small">Data stays on this phone only. Back up often.</p>
    <section className="card menu"><button className="bad" onClick={clear}>Clear application data</button></section>
    <h3>About</h3>
    <section className="card pad about">
      <img src="/icon.svg" alt="" width={56} height={56} />
      <b>PaisaPath</b>
      <span className="muted small">Version {process.env.NEXT_PUBLIC_VERSION || "dev"}</span>
      <p>Designed and built by <b>Faris</b></p>
      <a href="https://github.com/farixhere" target="_blank" rel="noreferrer">github.com/farixhere</a>
    </section>
  </>);
}
