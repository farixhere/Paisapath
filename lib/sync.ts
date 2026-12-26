// Decides what a sync should do, so a new or out-of-date phone can't quietly overwrite the cloud copy.
export type Meta = { user: string; stamp: string; hash: string };
export type Action = "push" | "pull" | "none" | "ask";

export function fingerprint(value: unknown) {
  // Key order is ignored because the database does not preserve it.
  const stable = (v: unknown): string =>
    Array.isArray(v) ? `[${v.map(stable).join(",")}]`
      : v && typeof v === "object" ? `{${Object.entries(v).filter(([, x]) => x !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => `${JSON.stringify(k)}:${stable(x)}`).join(",")}}`
        : JSON.stringify(v) ?? "null";
  let h = 5381;
  for (const c of stable(value)) h = ((h << 5) + h + c.charCodeAt(0)) | 0;
  return String(h);
}

export function decide(o: { user: string; meta: Meta | null; hash: string; empty: boolean; remote: { stamp: string; hash: string } | null }): Action {
  const { user, meta, hash, empty, remote } = o;
  const mine = meta?.user === user ? meta : null;
  const otherAccount = !!meta && meta.user !== user;
  if (!remote) return empty ? "none" : otherAccount ? "ask" : "push";
  if (remote.hash === hash) return "none";
  if (empty && !mine) return "pull";
  if (!mine) return "ask";
  if (remote.stamp === mine.stamp) return "push";
  return hash === mine.hash ? "pull" : "ask";
}
