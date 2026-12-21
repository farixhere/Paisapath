"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Briefcase, ChartColumn, HandCoins, Home, Users, List, Plus, ShoppingBag } from "lucide-react";
import { Tx, inr } from "../lib/money";
import { supabase } from "../lib/supabase";

// Temporary browser storage. Replace with Supabase (see HANDOFF.md).
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2);
export function useStored<T>(key: string) {
  const [data, setData] = useState<T[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    (async () => {
      try {
        if (!supabase) setData(JSON.parse(localStorage.getItem(key) || "[]"));
        else {
          const { data: auth } = await supabase.auth.getSession();
          if (!auth.session) return location.replace("/welcome");
          const res = await supabase.from("records").select("data").eq("key", key).maybeSingle();
          if (res.error) throw res.error;
          setData((res.data?.data as T[]) ?? []);
        }
        setReady(true);
      } catch { setError("Couldn’t read your saved records."); }
    })();
  }, [key]);
  async function save(next: T[]) {
    const before = data;
    try {
      setData(next);
      if (!supabase) localStorage.setItem(key, JSON.stringify(next));
      else {
        const { data: auth } = await supabase.auth.getSession();
        const res = await supabase.from("records").upsert({ user_id: auth.session?.user.id, key, data: next });
        if (res.error) throw res.error;
      }
      setError("");
      return true;
    } catch { setData(before); setError("Couldn’t save. Please try again."); return false; }
  }
  return [data, ready, error, save] as const;
}
export function useTx() {
  const [txs, ready, error, save] = useStored<Tx>("paisapath.tx.v1");
  return { txs, ready, error, save };
}

export function TxRow({ t }: { t: Tx }) {
  const inc = t.type === "income";
  const Icon = inc ? Briefcase : ShoppingBag;
  return (
    <div className="card flex items-center gap-3 p-3">
      <span className={`rounded-xl p-3 ${inc ? "bg-mint text-good" : "bg-peach text-bad"}`}><Icon size={20} /></span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{t.title}</p>
        <p className="text-sm text-muted">{t.category} · {t.date}</p>
      </div>
      <b className={`num ${inc ? "text-good" : "text-bad"}`}>{inc ? "+" : "−"}{inr(t.paise)}</b>
    </div>
  );
}

export function Nav() {
  const path = usePathname();
  if (path === "/welcome") return null;
  const items = [["/", "Home", Home], ["/add", "Add", Plus], ["/transactions", "Activity", List], ["/loans", "Loans", HandCoins], ["/groups", "Groups", Users], ["/reports", "Reports", ChartColumn]] as const;
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 flex justify-around border-t border-line bg-card p-2 md:top-0 md:right-auto md:w-48 md:flex-col md:justify-start md:gap-2 md:border-r md:p-4">
      {items.map(([href, label, Icon]) => (
        <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
          className={`flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-xs md:text-sm md:flex-row md:gap-3 ${path === href ? "bg-mint font-semibold" : "text-muted"}`}>
          <Icon size={22} />{label}
        </Link>
      ))}
    </nav>
  );
}
