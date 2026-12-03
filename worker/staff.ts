/// <reference types="@cloudflare/workers-types" />

import { fail, json, readJson, str, type Env } from "./shared";
import { hashPassword, temporaryPassword, toStaffUser, type StaffRow, type StaffUser } from "./auth";

// Staff accounts. Anyone signed in can add, reset, or remove other staff accounts.
// A temporary password is shown once; the person must choose their own before using the dashboard.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ID_RE = /^[0-9a-f-]{36}$/;

type StaffListRow = Pick<StaffRow, "id" | "email" | "name" | "must_change_password" | "role" | "created_at">;

export async function handleStaff(
  request: Request,
  env: Env,
  me: StaffUser,
  pathname: string,
  method: string,
): Promise<Response | null> {
  const db = env.DB;

  if (pathname === "/api/admin/staff" && method === "GET") {
    const { results } = await db
      .prepare("SELECT id, email, name, must_change_password, role, created_at FROM staff_users ORDER BY created_at ASC")
      .all<StaffListRow>();
    return json({
      staff: results.map((row) => ({
        id: row.id,
        email: row.email,
        name: row.name,
        mustChangePassword: row.must_change_password === 1,
        role: row.role === "teacher" ? "teacher" : "admin",
        createdAt: row.created_at,
        isCurrentUser: row.id === me.id,
      })),
    });
  }

  if (pathname === "/api/admin/staff" && method === "POST") {
    const body = await readJson(request);
    const name = str(body?.name, 80);
    const email = str(body?.email, 254)?.toLowerCase() ?? "";
    const role = body?.role === "teacher" ? "teacher" : "admin";
    if (!name) return fail("Add the person's name (up to 80 characters).");
    if (!EMAIL_RE.test(email)) return fail("Enter a valid email address.");
    const existing = await db.prepare("SELECT id FROM staff_users WHERE email = ?").bind(email).first();
    if (existing) return fail("A staff account already uses that email address.", 409);

    const password = temporaryPassword();
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    await db
      .prepare(
        "INSERT INTO staff_users (id, email, name, password_hash, session_version, must_change_password, role, created_at, updated_at) VALUES (?, ?, ?, ?, 1, 1, ?, ?, ?)",
      )
      .bind(id, email, name, await hashPassword(password), role, now, now)
      .run();
    const row = await db.prepare("SELECT * FROM staff_users WHERE id = ?").bind(id).first<StaffRow>();
    return json({ user: toStaffUser(row!), temporaryPassword: password }, 201);
  }

  const match = pathname.match(/^\/api\/admin\/staff\/([0-9a-f-]{36})(\/reset)?$/);
  if (!match || !ID_RE.test(match[1])) return null;
  const id = match[1];
  const isReset = !!match[2];

  if (isReset && method === "POST") {
    if (id === me.id) return fail("Use Change password to update your own password.");
    const row = await db.prepare("SELECT id FROM staff_users WHERE id = ?").bind(id).first();
    if (!row) return fail("That account could not be found.", 404);
    const password = temporaryPassword();
    await db
      .prepare(
        "UPDATE staff_users SET password_hash = ?, session_version = session_version + 1, must_change_password = 1, updated_at = ? WHERE id = ?",
      )
      .bind(await hashPassword(password), new Date().toISOString(), id)
      .run();
    return json({ temporaryPassword: password });
  }

  if (!isReset && method === "DELETE") {
    if (id === me.id) return fail("You cannot remove the account you are signed in with.");
    await db.prepare("DELETE FROM staff_users WHERE id = ?").bind(id).run();
    return json({ ok: true });
  }

  return null;
}
