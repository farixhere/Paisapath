"use client";
import { useState } from "react";
import { daily, monthGrid } from "../lib/budget";
import { localDate, money, sum, type Tx } from "../lib/data";
import { Icon, niceDate } from "./ui";

const short = (v: number) => (v >= 100000 ? `${+(v / 100000).toFixed(1)}L` : v >= 1000 ? `${+(v / 1000).toFixed(1)}k` : String(Math.round(v)));

// A month at a glance. With a monthly limit, days are green within the daily share and red above it.
export function SpendCalendar({ txs, month, limit }: { txs: Tx[]; month: string; limit: number }) {
  const { blanks, days } = monthGrid(month), spent = daily(txs, month), today = localDate();
  const [picked, setPicked] = useState(today.startsWith(month) ? today : "");
  const share = limit ? limit / days.length : 0, top = Math.max(1, ...Object.values(spent));
  const list = txs.filter((t) => t.amount < 0 && t.date === picked);
  const past = days.filter((d) => d <= today);
  return (
    <section className="card pad stack calendar">
      <div className="week" aria-hidden="true">{["S", "M", "T", "W", "T", "F", "S"].map((d, i) => <span key={i}>{d}</span>)}</div>
      <div className="week">
        {Array.from({ length: blanks }, (_, i) => <span key={`b${i}`} />)}
        {days.map((d) => {
          const v = spent[d] ?? 0, over = share > 0 && v > share;
          const heat = v ? Math.round(18 + 50 * Math.min(1, v / (share ? share * 2 : top))) : 0;
          return (
            <button key={d} type="button" aria-pressed={picked === d} aria-label={`${niceDate(d)}: ${v ? `${money(v)} spent` : "nothing spent"}`} className={`${over ? "over" : ""}${d === today ? " today" : ""}`}
              style={{ "--heat": `${heat}%` } as React.CSSProperties} onClick={() => setPicked(d)}>
              {Number(d.slice(8))}<small>{v ? short(v) : ""}</small>
            </button>
          );
        })}
      </div>
      <p className="muted small">{limit ? `Daily share ${money(Math.round(share))}. ${past.filter((d) => (spent[d] ?? 0) <= share).length} of ${past.length} days within it.` : "Set a monthly limit to see which days ran high."}</p>
      {picked && <div className="rows">
        <div className="row between"><h2>{niceDate(picked)}</h2><b className="num">{money(sum(list.map((t) => -t.amount)))}</b></div>
        {!list.length && <p className="muted">Nothing spent.</p>}
        {list.map((t) => <div key={t.id} className="item"><span className="dot"><Icon name={t.category} /></span><span className="grow"><b className="clip">{t.name}</b><small>{t.category}</small></span><b className="num">−{money(-t.amount)}</b></div>)}
      </div>}
    </section>
  );
}
