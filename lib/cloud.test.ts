import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { finishLink, getSession, resendConfirmation, signIn, signUp } from "./cloud.ts";

const store = new Map<string, string>();
const sent: { url: string; body: Record<string, string> }[] = [];
let reply = { status: 200, body: {} as unknown };
Object.assign(globalThis, {
  localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) },
  location: { origin: "http://localhost:3000", pathname: "/" },
  fetch: async (url: string, init: RequestInit) => { sent.push({ url, body: JSON.parse(String(init.body ?? "{}")) }); return new Response(JSON.stringify(reply.body), { status: reply.status }); },
});
beforeEach(() => { store.clear(); sent.length = 0; reply = { status: 200, body: {} }; });

const app = "com.farixhere.paisapath://login";
const session = { access_token: "a", refresh_token: "r", expires_in: 3600, user: { id: "u", email: "a@b.co" } };

test("confirmation link signs in the phone that signed up", async () => {
  assert.equal(await signUp("a@b.co", "password1"), null);
  assert.equal(sent[0].body.code_challenge_method, "s256");
  reply.body = session;
  assert.ok(await finishLink(`${app}?code=xyz`));
  assert.equal(sent[1].body.auth_code, "xyz");
  assert.equal(getSession()?.user.id, "u");
});

test("a code this phone never asked for is ignored", async () => {
  assert.equal(await finishLink(`${app}?code=xyz`), null);
  assert.equal(sent.length, 0);
});

test("tokens placed in a link never sign anyone in", async () => {
  assert.equal(await finishLink(`${app}#access_token=a&refresh_token=r&expires_in=3600`), null);
  assert.equal(getSession(), null);
});

test("expired links explain themselves without echoing the link's text", async () => {
  for (const url of [`${app}?error=access_denied&error_code=otp_expired&error_description=EVIL`, `${app}#error_code=otp_expired`]) {
    await assert.rejects(finishLink(url), (e: Error) => /expired or was already used/.test(e.message) && !e.message.includes("EVIL"));
  }
});

test("a late confirmation tap asks for a normal sign-in", async () => {
  await signUp("a@b.co", "password1");
  reply = { status: 422, body: { error_code: "flow_state_expired" } };
  await assert.rejects(finishLink(`${app}?code=xyz`), /sign in with your password/);
});

test("resend asks for a signup email with a fresh challenge", async () => {
  await resendConfirmation("a@b.co");
  assert.match(sent[0].url, /\/auth\/v1\/resend\?redirect_to=/);
  assert.equal(sent[0].body.type, "signup");
  assert.ok(sent[0].body.code_challenge);
});

test("timeouts and unconfirmed accounts get clear errors", async () => {
  reply = { status: 504, body: { error_code: "request_timeout" } };
  await assert.rejects(signUp("a@b.co", "password1"), /took too long/);
  reply = { status: 400, body: { error_code: "email_not_confirmed" } };
  await assert.rejects(signIn("a@b.co", "password1"), (e: Error & { code?: string }) => e.code === "email_not_confirmed");
});
