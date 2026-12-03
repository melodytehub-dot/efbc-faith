/// <reference types="@cloudflare/workers-types" />

import { fail, json, readJson, str, type Env } from "./shared";

// Staff sign-in: each person has their own account. Passwords are stored as salted PBKDF2 hashes.
// A session cookie is signed with SESSION_SECRET and carries the account's session version,
// so changing a password or resetting it signs out every existing session for that account.

const SESSION_COOKIE = "efbc_admin";
const SESSION_SECONDS = 12 * 60 * 60;
const PBKDF2_ITERATIONS = 100000;
const MIN_PASSWORD = 10;
const MAX_PASSWORD = 200;
const encoder = new TextEncoder();

export type StaffRow = {
  id: string;
  email: string;
  name: string;
  password_hash: string;
  session_version: number;
  must_change_password: number;
  role: string;
  created_at: string;
  updated_at: string;
};

export type StaffUser = {
  id: string;
  email: string;
  name: string;
  mustChangePassword: boolean;
  role: "admin" | "teacher";
};

export function toStaffUser(row: StaffRow): StaffUser {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    mustChangePassword: row.must_change_password === 1,
    role: row.role === "teacher" ? "teacher" : "admin",
  };
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array {
  return Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
}

function toHex(bytes: ArrayBuffer): string {
  return [...new Uint8Array(bytes)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

async function derive(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations, hash: "SHA-256" }, key, 256);
  return new Uint8Array(bits);
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derive(password, salt, PBKDF2_ITERATIONS);
  return `pbkdf2-sha256$${PBKDF2_ITERATIONS}$${toBase64(salt)}$${toBase64(hash)}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, iterationText, saltText, hashText] = stored.split("$");
  const iterations = Number(iterationText);
  if (scheme !== "pbkdf2-sha256" || !Number.isInteger(iterations) || !saltText || !hashText) return false;
  const expected = fromBase64(hashText);
  const actual = await derive(password, fromBase64(saltText), iterations);
  if (actual.length !== expected.length) return false;
  let difference = 0;
  for (let i = 0; i < actual.length; i++) difference |= actual[i] ^ expected[i];
  return difference === 0;
}

function passwordProblem(password: string): string | null {
  if (password.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters for the password.`;
  if (password.length > MAX_PASSWORD) return `Use ${MAX_PASSWORD} characters or fewer.`;
  return null;
}

export function temporaryPassword(): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(14));
  return [...bytes].map((byte) => alphabet[byte % alphabet.length]).join("");
}

async function sign(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return toHex(await crypto.subtle.sign("HMAC", key, encoder.encode(message)));
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return difference === 0;
}

async function sessionCookie(env: Env, id: string, sessionVersion: number): Promise<string> {
  const expires = Date.now() + SESSION_SECONDS * 1000;
  const payload = `${id}.${expires}.${sessionVersion}`;
  const signature = await sign(env.SESSION_SECRET!, payload);
  return `${SESSION_COOKIE}=${payload}.${signature}; Path=/; Max-Age=${SESSION_SECONDS}; HttpOnly; Secure; SameSite=Strict`;
}

export function clearSessionCookie(): string {
  return `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`;
}

export async function currentStaff(request: Request, env: Env): Promise<StaffUser | null> {
  if (!env.SESSION_SECRET) return null;
  const cookie = request.headers.get("cookie") ?? "";
  const match = cookie.match(new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([^;]+)`));
  if (!match) return null;
  const [id, expires, version, signature] = match[1].split(".");
  if (!id || !expires || !version || !signature || Number(expires) < Date.now()) return null;
  if (!safeEqual(signature, await sign(env.SESSION_SECRET, `${id}.${expires}.${version}`))) return null;
  const row = await env.DB.prepare("SELECT * FROM staff_users WHERE id = ?").bind(id).first<StaffRow>();
  if (!row || row.session_version !== Number(version)) return null;
  return toStaffUser(row);
}

const BAD_LOGIN = "That email and password do not match.";
const OWNER_EMAIL = "chinley10@gmail.com";

// First sign-in only: if no staff accounts exist yet, the owner can sign in with the ADMIN_PASSWORD secret
// and the account is created with that password stored as a hash. Delete the secret afterwards.
async function bootstrapOwner(env: Env, email: string, password: string): Promise<StaffRow | null> {
  if (email !== OWNER_EMAIL || !env.ADMIN_PASSWORD || password !== env.ADMIN_PASSWORD) return null;
  const count = await env.DB.prepare("SELECT COUNT(*) AS n FROM staff_users").first<{ n: number }>();
  if ((count?.n ?? 0) > 0) return null;
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  await env.DB.prepare(
    "INSERT INTO staff_users (id, email, name, password_hash, session_version, must_change_password, created_at, updated_at) VALUES (?, ?, ?, ?, 1, 0, ?, ?)",
  )
    .bind(id, email, "Church administrator", await hashPassword(password), now, now)
    .run();
  return env.DB.prepare("SELECT * FROM staff_users WHERE id = ?").bind(id).first<StaffRow>();
}

export async function login(request: Request, env: Env): Promise<Response> {
  if (!env.SESSION_SECRET) return fail("Sign-in is not set up yet. Please try again later.", 503);
  const body = await readJson(request);
  const email = str(body?.email, 254)?.toLowerCase() ?? "";
  const password = typeof body?.password === "string" ? body.password : "";
  const row = email
    ? await env.DB.prepare("SELECT * FROM staff_users WHERE email = ?").bind(email).first<StaffRow>()
    : null;
  if (!row) {
    const owner = await bootstrapOwner(env, email, password);
    if (owner) return json({ user: toStaffUser(owner) }, 200, { "set-cookie": await sessionCookie(env, owner.id, owner.session_version) });
    // Spend the same time hashing as a real check so unknown emails are not easy to spot.
    await hashPassword(password || "placeholder-password");
    return fail(BAD_LOGIN, 401);
  }
  if (!password || !(await verifyPassword(password, row.password_hash))) return fail(BAD_LOGIN, 401);
  return json({ user: toStaffUser(row) }, 200, {
    "set-cookie": await sessionCookie(env, row.id, row.session_version),
  });
}

export async function changePassword(request: Request, env: Env, me: StaffUser): Promise<Response> {
  const body = await readJson(request);
  const current = typeof body?.currentPassword === "string" ? body.currentPassword : "";
  const next = typeof body?.newPassword === "string" ? body.newPassword : "";
  const row = await env.DB.prepare("SELECT * FROM staff_users WHERE id = ?").bind(me.id).first<StaffRow>();
  if (!row) return fail("Please sign in to continue.", 401);
  if (!current || !(await verifyPassword(current, row.password_hash))) {
    return fail("The current password is not correct.", 400);
  }
  const problem = passwordProblem(next);
  if (problem) return fail(problem);
  if (next === current) return fail("Choose a password that is different from the current one.");
  const version = row.session_version + 1;
  await env.DB.prepare(
    "UPDATE staff_users SET password_hash = ?, session_version = ?, must_change_password = 0, updated_at = ? WHERE id = ?",
  )
    .bind(await hashPassword(next), version, new Date().toISOString(), me.id)
    .run();
  return json({ ok: true, user: { ...me, mustChangePassword: false } }, 200, {
    "set-cookie": await sessionCookie(env, me.id, version),
  });
}
