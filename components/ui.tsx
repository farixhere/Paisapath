"use client";
import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";
import type { Data } from "../lib/data";
import { money } from "../lib/data";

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
const ICONS: Record<string, string> = {
  home: "M4 11l8-7 8 7M6 10v10h12V10", swap: "M8 20V5M4.5 8.5L8 5l3.5 3.5M16 4v15M12.5 15.5L16 19l3.5-3.5",
  trips: "M4 8h16v12H4zM9 8V5h6v3", pie: "M12 3a9 9 0 109 9h-9zM15 3.5A8 8 0 0120.500 9H15z", grid: "M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM14 14h5v5h-5z",
  up: "M7 17L17 7M9 7h8v8", down: "M7 7l10 10M17 9v8H9", back: "M19 12H5M11 6l-6 6 6 6", next: "M5 12h14M13 6l6 6-6 6", plus: "M12 5v14M5 12h14",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6z", eyeOff: "M3 3l18 18M10 5.2A10 10 0 0122 12a17 17 0 01-3 3.800M6 6.500A17 17 0 002 12s4 7 10 7a10 10 0 004-.800",
  Food: "M6 3v7a2 2 0 004 0V3M8 12v9M17 3c-2 1-3 4-3 8h3v10", Travel: "M6 4h12v12H6zM6 10h12M9 20l1-4M15 20l-1-4", Transport: "M6 4h12v12H6zM6 10h12M9 20l1-4M15 20l-1-4",
  Education: "M2 9l10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5", Shopping: "M5 8h14l-1 12H6zM9 8V6a3 3 0 016 0v2", Accommodation: "M3 18V6M3 14h18v4M7 11h5v3M12 11h6a3 3 0 013 3",
  Tickets: "M3 7h18v4a2 2 0 000 4v3H3v-3a2 2 0 000-4zM14 7v11", Income: "M12 4v12M7 11l5 5 5-5M5 20h14", Other: "M6 12h.010M12 12h.010M18 12h.010",
  lend: "M7 7h11l-3-3M17 17H6l3 3M12 9.5a2.500 2.500 0 100 5 2.500 2.500 0 000-5z",
  user: "M12 4a4 4 0 100 8 4 4 0 000-8zM4 20c1-4 5-6 8-6s7 2 8 6", sun: "M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500L19 19M19 5l-1.500 1.500M6.500 17.500L5 19",
};
export const Icon = ({ name }: { name: string }) => <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[name] ?? ICONS.Other} /></svg>;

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
// Paisa, the coin who has opinions about your money.
export function Coin({ mood = "happy" }: { mood?: "happy" | "worried" | "sleepy" }) {
  const mouth = { happy: "M22 40q10 10 20 0", worried: "M23 45q9-8 18 0", sleepy: "M26 43h12" }[mood];
  return (
    <svg className="coin" viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="29" fill="#ffd45c" stroke="#e59f16" strokeWidth="4" />
      <circle cx="32" cy="32" r="22" fill="none" stroke="#fff1b8" strokeWidth="2" />
      {mood === "sleepy" ? <path d="M19 28h8M37 28h8" stroke="#3b2a05" strokeWidth="3" strokeLinecap="round" /> : <><circle cx="23" cy="27" r="3.5" fill="#3b2a05" /><circle cx="41" cy="27" r="3.5" fill="#3b2a05" /></>}
      <path d={mouth} fill="none" stroke="#3b2a05" strokeWidth="3.500" strokeLinecap="round" />
    </svg>
  );
}
export const Empty = ({ title, hint, children }: { title: string; hint: string; children?: ReactNode }) => (
  <div className="card empty"><Coin mood="sleepy" /><strong>{title}</strong><p>{hint}</p>{children}</div>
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
  if (!total) return <p className="muted">No expenses to chart yet.</p>;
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
