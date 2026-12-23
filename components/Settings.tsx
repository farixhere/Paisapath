"use client";
import { useRef, type ChangeEvent } from "react";
import { emptyData, localDate, makeBackup, parseBackup, txCsv, tripCsv, type Settings as Prefs } from "../lib/data";
import { saveFile } from "../lib/files";
import { Field, useApp } from "./ui";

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
    <section className="card pad stack"><h2>Profile and display</h2>
      <Field label="Your name"><input maxLength={30} value={data.settings.name} onChange={(e) => set({ name: e.target.value })} /></Field>
      <Field label="Theme"><select value={data.settings.theme} onChange={(e) => set({ theme: e.target.value as Prefs["theme"] })}><option value="system">Match device</option><option value="light">Light</option><option value="dark">Dark</option></select></Field>
      <p className="muted">Currency: Indian Rupee (₹)</p>
    </section>
    <section className="card pad stack"><h2>Backup and restore</h2>
      <p className="muted">Your records stay on this device only. Uninstalling the app erases them, so back up often.</p>
      <button className="btn" onClick={() => save(`paisapath-backup-${localDate()}.json`, makeBackup(data, recovery()), "application/json")}>Back up all data</button>
      <button className="btn ghost" onClick={() => input.current?.click()}>Restore from file</button>
      <input ref={input} type="file" accept=".json,.txt,application/json,text/plain" hidden onChange={restore} />
    </section>
    <section className="card pad stack"><h2>Reports</h2>
      <button className="btn ghost" onClick={() => save("paisapath-transactions.csv", txCsv(data.transactions), "text/csv")}>Export transactions (CSV)</button>
      <button className="btn ghost" disabled={!data.trips.length} onClick={() => save("paisapath-trips.csv", data.trips.map((t) => tripCsv(t).slice(1)).join("\r\n\r\n"), "text/csv")}>Export all trips (CSV)</button>
    </section>
    <section className="card pad stack"><h2>Danger zone</h2><button className="btn danger" onClick={clear}>Clear application data</button></section>
  </>);
}
