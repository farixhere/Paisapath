"use client";
import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";
import type { Data } from "../lib/data";
import { money } from "../lib/data";
import { ICONS } from "../lib/icons";
import { Pip, type Mood } from "./Pip";

export type Ctx = {
  data: Data;
  update: (patch: Partial<Data>) => boolean;
  toast: (text: string) => void;
  party: () => void;
  sync: { user: string; status: string; run: () => Promise<void> };
  ask: (text: string, action?: string, word?: string, cancel?: string) => Promise<boolean>;
  go: (path: string) => void;
};
export const AppContext = createContext<Ctx | null>(null);
export const useApp = () => useContext(AppContext)!;

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!ref.current?.open) ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} className="sheet" aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <div className="row between"><h2>{title}</h2><button type="button" className="link" data-close onClick={onClose}>Close</button></div>
      {children}
    </dialog>
  );
}
export const Icon = ({ name }: { name: string }) => <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONS[name] ?? ICONS.Other }} />;

// Rupee amount with the paise faded.
export function Amount({ value }: { value: number }) {
  const [whole, paise] = money(value).split(".");
  return <>{whole}{paise && <span className="paise">.{paise}</span>}</>;
}
export const niceDate = (d?: string) => {
  if (!d) return "No date";
  const date = new Date(`${d}T00:00:00`);
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", ...(date.getFullYear() !== new Date().getFullYear() && { year: "numeric" }) });
};
export const Tabs = <T extends string>({ items, value, onChange }: { items: readonly T[]; value: T; onChange: (v: T) => void }) => (
  <div className="tabs">{items.map((i) => <button key={i} type="button" aria-pressed={value === i} onClick={() => onChange(i)}>{i}</button>)}</div>
);
export function Bubbles({ items }: { items: { name: string; total: number }[] }) {
  const total = items.reduce((a, i) => a + i.total, 0), top = Math.max(...items.map((i) => i.total));
  return (
    <ul className="bubbles">{items.map((i) => {
      const share = (i.total / total) * 100;
      return (
        <li key={i.name} style={{ width: `${Math.round(96 + 70 * Math.sqrt(i.total / top))}px`, "--share": `${share}%` } as React.CSSProperties} title={money(i.total)}>
          <Icon name={i.name} /><span>{i.name}</span><b>{share.toFixed(1)}%</b>
        </li>
      );
    })}</ul>
  );
}
export const Field = ({ label, children }: { label: string; children: ReactNode }) => <label className="field"><span>{label}</span>{children}</label>;
export const Empty = ({ title, hint, mood = "neutral", children }: { title: string; hint: string; mood?: Mood; children?: ReactNode }) => (
  <div className="card empty"><Pip mood={mood} /><strong>{title}</strong><p>{hint}</p>{children}</div>
);
export function Bar({ label, value, max, note, tone = "" }: { label: string; value: number; max: number; note?: string; tone?: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className="bar">
      <div className="row between"><span className="clip">{label}</span><span className="num">{note ?? money(value)}</span></div>
      <div className="track" role="img" aria-label={`${label}: ${Math.round(pct)}%`}><i className={tone} style={{ width: `${pct}%` }} /></div>
    </div>
  );
}
const COLORS = ["#0d7a55", "#a6d94a", "#4c7bd9", "#d9604c", "#8b6bc7", "#6b7d78"];
export function Donut({ items }: { items: { name: string; total: number }[] }) {
  const total = items.reduce((a, i) => a + i.total, 0);
  if (!total) return <div className="empty"><Pip mood="thinking" size="sm" /><p>No expenses to chart yet.</p></div>;
  const share = (list: { total: number }[]) => (list.reduce((a, i) => a + i.total, 0) / total) * 100;
  const stops = items.map((_, n) => `${COLORS[n % COLORS.length]} ${share(items.slice(0, n))}% ${share(items.slice(0, n + 1))}%`);
  return (
    <div className="donut-wrap">
      <div className="donut" style={{ background: `conic-gradient(${stops.join(",")})` }} role="img" aria-label="Spending by category" />
      <ul className="legend">{items.map((i, n) => <li key={i.name}><i style={{ background: COLORS[n % COLORS.length] }} /><span className="clip">{i.name}</span><b className="num">{money(i.total)}</b><small>{Math.round((i.total / total) * 100)}%</small></li>)}</ul>
    </div>
  );
}
export function Columns({ rows, names }: { rows: { label: string; a: number; b?: number }[]; names: string[] }) {
  const max = Math.max(1, ...rows.flatMap((r) => [r.a, r.b ?? 0]));
  return (<>
    <div className="columns">{rows.map((r, n) => (
      <div key={n} className="col" title={`${r.label}: ${money(r.a)}${r.b !== undefined ? ` / ${money(r.b)}` : ""}`}>
        <div className="pair"><i style={{ height: `${(r.a / max) * 100}%` }} />{r.b !== undefined && <i className="b" style={{ height: `${(r.b / max) * 100}%` }} />}</div>
        <small className="clip">{r.label}</small>
      </div>
    ))}</div>
    <div className="keys">{names.map((n, i) => <span key={n}><i className={i ? "b" : ""} />{n}</span>)}</div>
    <details><summary>Show figures</summary><ul className="figures">{rows.map((r, n) => <li key={n}><span className="clip">{r.label}</span><span className="num">{money(r.a)}{r.b !== undefined && ` / ${money(r.b)}`}</span></li>)}</ul></details>
  </>);
}
