import { money } from "../lib/data";
import { Icon } from "./ui";

const TINTS = ["#d9fb7a", "#6fe3c4", "#ffd39a", "#9fc6ff", "#ffb0a0", "#d5c2ff"];

// Spending split into frosted glass: one "path" bar for the whole month, then a pane per category.
export function GlassSpend({ items, total, label }: { items: { name: string; total: number }[]; total: number; label: string }) {
  return (
    <div className="glass-spend">
      <div className="pane lead">
        <span>{label}</span>
        <b className="num">{money(total)}</b>
        <div className="path" role="img" aria-label="Share of spending by category">{items.map((i, n) => <i key={i.name} style={{ flexGrow: i.total, background: TINTS[n % TINTS.length] }} />)}</div>
      </div>
      <ul>{items.map((i, n) => {
        const share = Math.round((i.total / total) * 100);
        return (
          <li key={i.name} className="pane" style={{ "--tint": TINTS[n % TINTS.length], "--share": `${share}%` } as React.CSSProperties}>
            <span className="row between"><em><Icon name={i.name} /></em><small>{share}%</small></span>
            <span className="clip">{i.name}</span><b className="num">{money(i.total)}</b>
          </li>
        );
      })}</ul>
    </div>
  );
}
