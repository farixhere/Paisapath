// Accounts and cloud backup through Supabase's REST API. The key below is a public one:
// row level security lets each signed-in person reach only their own row.
import { Capacitor } from "@capacitor/core";

const URL_BASE = "https://oatniftdutgydpnowpig.supabase.co";
const KEY = "sb_publishable_QPTycrveZrmo8OmeV0eV3w_7jjkNQ74";
export const NATIVE_REDIRECT = "com.farixhere.paisapath://login";
const SESSION = "paisapath-session", RESET = "paisapath-reset", VERIFIER = "paisapath-verifier";

export type Session = { access_token: string; refresh_token: string; expires_at: number; user: { id: string; email?: string } };

export const getSession = (): Session | null => { try { return JSON.parse(localStorage.getItem(SESSION) ?? "null"); } catch { return null; } };
const redirect = () => (Capacitor.isNativePlatform() ? NATIVE_REDIRECT : location.origin + location.pathname);

async function call(path: string, init: RequestInit = {}, token?: string) {
  let res: Response;
  try {
    res = await fetch(URL_BASE + path, { ...init, headers: { apikey: KEY, "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }), ...init.headers } });
  } catch { throw new Error("No internet connection."); }
  const text = await res.text();
  let body: Record<string, unknown> = {};
  try { body = text ? JSON.parse(text) : {}; } catch { /* not JSON */ }
  if (!res.ok) {
    const code = String(body.error_code ?? body.code ?? "");
    const friendly: Record<string, string> = {
      invalid_credentials: "Wrong email or password.", email_not_confirmed: "Open the confirmation link in your email first.",
      user_already_exists: "That account already exists. Try signing in.", weak_password: "Use a longer password (6 or more characters).",
      email_address_not_authorized: "Email sign-up isn’t open to this address yet. Use Google sign-in.",
      over_email_send_rate_limit: "Too many emails sent. Try again in an hour.",
    };
    throw Object.assign(new Error(friendly[code] ?? String(body.msg ?? body.message ?? "Something went wrong. Try again.")), { status: res.status });
  }
  return body;
}

function keep(body: Record<string, unknown>) {
  const b = body as unknown as Session & { expires_in: number };
  const session: Session = { access_token: b.access_token, refresh_token: b.refresh_token, expires_at: Date.now() + b.expires_in * 1000, user: { id: b.user.id, email: b.user.email } };
  localStorage.setItem(SESSION, JSON.stringify(session));
  return session;
}

export const signIn = async (email: string, password: string) =>
  keep(await call("/auth/v1/token?grant_type=password", { method: "POST", body: JSON.stringify({ email, password }) }));

// Returns null when the account needs its email confirmed first.
export async function signUp(email: string, password: string) {
  const body = await call(`/auth/v1/signup?redirect_to=${encodeURIComponent(redirect())}`, { method: "POST", body: JSON.stringify({ email, password }) });
  return body.access_token ? keep(body) : null;
}

export async function providers() {
  try { return (await call("/auth/v1/settings")).external as Record<string, boolean>; } catch { return {}; }
}

async function pkce() {
  const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const verifier = b64(crypto.getRandomValues(new Uint8Array(48)));
  localStorage.setItem(VERIFIER, verifier);
  return b64(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
}

export async function startOAuth(provider: string) {
  localStorage.removeItem(RESET);
  const challenge = await pkce();
  // On Android this opens the phone's browser, which Google requires.
  location.href = `${URL_BASE}/auth/v1/authorize?provider=${provider}&redirect_to=${encodeURIComponent(redirect())}&code_challenge=${challenge}&code_challenge_method=s256`;
}

export async function sendReset(email: string) {
  const challenge = await pkce();
  await call(`/auth/v1/recover?redirect_to=${encodeURIComponent(redirect())}`, { method: "POST", body: JSON.stringify({ email, code_challenge: challenge, code_challenge_method: "s256" }) });
  localStorage.setItem(RESET, "1");
}
export const resetPending = () => localStorage.getItem(RESET) === "1";
export async function setPassword(password: string) {
  await call("/auth/v1/user", { method: "PUT", body: JSON.stringify({ password }) }, await token());
  localStorage.removeItem(RESET);
}
export const cancelReset = () => localStorage.removeItem(RESET);

export async function finishOAuth(url: string) {
  const code = new URL(url).searchParams.get("code"), verifier = localStorage.getItem(VERIFIER);
  if (!code || !verifier) return null;
  localStorage.removeItem(VERIFIER);
  return keep(await call("/auth/v1/token?grant_type=pkce", { method: "POST", body: JSON.stringify({ auth_code: code, code_verifier: verifier }) }));
}

async function token() {
  const s = getSession();
  if (!s) throw new Error("Sign in again.");
  if (s.expires_at - Date.now() > 60_000) return s.access_token;
  try {
    return keep(await call("/auth/v1/token?grant_type=refresh_token", { method: "POST", body: JSON.stringify({ refresh_token: s.refresh_token }) })).access_token;
  } catch (e) {
    const status = (e as { status?: number }).status;
    if (status === 400 || status === 401) { localStorage.removeItem(SESSION); throw new Error("Your sign-in expired. Sign in again."); }
    throw e;
  }
}

export async function signOut() {
  const s = getSession();
  localStorage.removeItem(SESSION);
  if (s) await call("/auth/v1/logout?scope=local", { method: "POST" }, s.access_token).catch(() => {});
}

export type Remote = { data: unknown; updated_at: string };
export async function fetchBackup(): Promise<Remote | null> {
  const rows = (await call("/rest/v1/backups?select=data,updated_at", {}, await token())) as unknown as Remote[];
  return rows[0] ?? null;
}
// Writes only if the cloud copy is still the one we last saw; returns null if it moved.
export async function pushBackup(data: unknown, seen: string | null): Promise<string | null> {
  const s = await token();
  const path = seen ? `/rest/v1/backups?user_id=eq.${getSession()!.user.id}&updated_at=eq.${encodeURIComponent(seen)}` : "/rest/v1/backups";
  try {
    const rows = (await call(path, { method: seen ? "PATCH" : "POST", body: JSON.stringify({ data }), headers: { Prefer: "return=representation" } }, s)) as unknown as Remote[];
    return rows[0]?.updated_at ?? null;
  } catch (e) {
    if ((e as { status?: number }).status === 409) return null;
    throw e;
  }
}

// Removes the sign-in and its cloud backup for good. Records on this phone are not touched.
export async function deleteAccount() {
  await call("/rest/v1/rpc/delete_my_account", { method: "POST", body: "{}" }, await token());
  localStorage.removeItem(SESSION);
  localStorage.removeItem("paisapath-sync");
}
