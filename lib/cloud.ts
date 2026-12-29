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

const SLOW = "The server took too long, so the email may not have been sent. Wait a minute, then try again.";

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
      invalid_credentials: "Wrong email or password.", email_not_confirmed: "Open the confirmation link in your email first. Check spam too.",
      user_already_exists: "That account already exists. Try signing in.", weak_password: "Use a longer password (6 or more characters).",
      email_address_not_authorized: "Email sign-up isn’t open to this address yet. Use Google sign-in.",
      over_email_send_rate_limit: "Too many emails just now. Wait a minute, then try again. If it keeps happening, try in an hour.",
      request_timeout: SLOW, same_password: "Choose a password that’s different from your current one.",
      reauthentication_needed: "For safety, sign out and use “Forgot password” instead.",
      current_password_required: "For safety, sign out and use “Forgot password” instead.",
    };
    throw Object.assign(new Error(friendly[code] ?? (res.status === 504 ? SLOW : String(body.msg ?? body.message ?? "Something went wrong. Try again."))), { status: res.status, code });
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
// The PKCE challenge lets the confirmation link sign this phone in, and no other.
export async function signUp(email: string, password: string) {
  localStorage.removeItem(RESET);
  const body = await call(`/auth/v1/signup?redirect_to=${encodeURIComponent(redirect())}`, { method: "POST", body: JSON.stringify({ email, password, ...(await challenge()) }) });
  return body.access_token ? keep(body) : null;
}

export async function resendConfirmation(email: string) {
  localStorage.removeItem(RESET);
  await call(`/auth/v1/resend?redirect_to=${encodeURIComponent(redirect())}`, { method: "POST", body: JSON.stringify({ type: "signup", email, ...(await challenge()) }) });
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

const challenge = async () => ({ code_challenge: await pkce(), code_challenge_method: "s256" });

export async function startOAuth(provider: string) {
  localStorage.removeItem(RESET);
  const code = await pkce();
  // On Android this opens the phone's browser, which Google requires.
  location.href = `${URL_BASE}/auth/v1/authorize?provider=${provider}&redirect_to=${encodeURIComponent(redirect())}&code_challenge=${code}&code_challenge_method=s256`;
}

export async function sendReset(email: string) {
  const proof = await challenge();
  await call(`/auth/v1/recover?redirect_to=${encodeURIComponent(redirect())}`, { method: "POST", body: JSON.stringify({ email, ...proof }) });
  localStorage.setItem(RESET, "1");
}
export const resetPending = () => localStorage.getItem(RESET) === "1";
export async function setPassword(password: string) {
  await call("/auth/v1/user", { method: "PUT", body: JSON.stringify({ password }) }, await token());
  localStorage.removeItem(RESET);
}
export const cancelReset = () => localStorage.removeItem(RESET);

// Handles the app link that Google sign-in and email links come back through.
// Any web page can open that link, so its wording is never shown to the person.
export async function finishLink(url: string) {
  const { searchParams: query, hash } = new URL(url), fragment = new URLSearchParams(hash.slice(1));
  const get = (k: string) => query.get(k) ?? fragment.get(k);
  const failed = get("error_code") ?? get("error");
  if (failed) throw new Error(failed === "otp_expired" ? "That email link has expired or was already used. Ask for a new one." : "That sign-in didn’t finish. Please try again.");
  const code = query.get("code"), verifier = localStorage.getItem(VERIFIER);
  if (!code || !verifier) return null;
  localStorage.removeItem(VERIFIER);
  try {
    return keep(await call("/auth/v1/token?grant_type=pkce", { method: "POST", body: JSON.stringify({ auth_code: code, code_verifier: verifier }) }));
  } catch (e) {
    if (!(e as { status?: number }).status) throw e;
    throw new Error("Couldn’t sign you in from that link. If you were confirming your email, sign in with your password. To reset it, ask for a new link.");
  }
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
