/// <reference types="@cloudflare/workers-types" />

import { fail, json, readJson, str, type Env } from "./shared";

// Finished quiz rounds are saved with the player's name for church teachers.

export const ROUND_QUESTIONS = 50;
export const ROUND_SECONDS = 30 * 60;
const ROUND_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function submitQuizResult(request: Request, env: Env): Promise<Response> {
  const body = await readJson(request);
  const id = body?.roundId ?? crypto.randomUUID();
  const name = str(body?.fullName, 60);
  const score = Number(body?.score);
  const total = Number(body?.total);
  const secondsUsed = Number(body?.secondsUsed);
  const timedOut = body?.timedOut === true;
  if (typeof id !== "string" || !ROUND_ID.test(id)) return fail("That quiz round is not valid.");
  if (!name || name.length < 2) return fail("Please enter your full name.");
  if (!Number.isInteger(total) || total < 1 || total > ROUND_QUESTIONS) return fail("That quiz round is not valid.");
  if (!Number.isInteger(score) || score < 0 || score > total) return fail("That quiz score is not valid.");
  if (!Number.isInteger(secondsUsed) || secondsUsed < 0 || secondsUsed > ROUND_SECONDS + 60) {
    return fail("That quiz time is not valid.");
  }
  await env.DB.prepare(
    "INSERT INTO quiz_results (id, full_name, score, total, seconds_used, timed_out, submitted_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING",
  )
    .bind(id, name, score, total, secondsUsed, timedOut ? 1 : 0, new Date().toISOString())
    .run();
  return json({ ok: true }, 201);
}

export async function listQuizResults(env: Env): Promise<Response> {
  const { results } = await env.DB.prepare(
    "SELECT id, full_name, score, total, seconds_used, timed_out, submitted_at FROM quiz_results ORDER BY submitted_at DESC LIMIT 1000",
  ).all<{
    id: string;
    full_name: string;
    score: number;
    total: number;
    seconds_used: number;
    timed_out: number;
    submitted_at: string;
  }>();
  return json({
    results: results.map((row) => ({
      id: row.id,
      fullName: row.full_name,
      score: row.score,
      total: row.total,
      secondsUsed: row.seconds_used,
      timedOut: row.timed_out === 1,
      submittedAt: row.submitted_at,
    })),
  });
}

// Questions written by teachers and staff. The quiz adds them to the bank.

type CustomRow = {
  id: string;
  question: string;
  answer: string;
  wrong_1: string;
  wrong_2: string;
  wrong_3: string;
  author_name: string;
};

export async function listPublicQuizQuestions(env: Env): Promise<Response> {
  const { results } = await env.DB.prepare(
    "SELECT id, question, answer, wrong_1, wrong_2, wrong_3, author_name FROM quiz_custom_questions ORDER BY created_at LIMIT 500",
  ).all<CustomRow>();
  return json({ questions: results.map((row) => ({ q: row.question, a: row.answer, o: [row.wrong_1, row.wrong_2, row.wrong_3] })) });
}

export async function handleQuizQuestionsAdmin(request: Request, env: Env, pathname: string, method: string, authorName: string) {
  if (pathname === "/api/admin/quiz-questions" && method === "GET") {
    const { results } = await env.DB.prepare(
      "SELECT id, question, answer, wrong_1, wrong_2, wrong_3, author_name FROM quiz_custom_questions ORDER BY created_at DESC LIMIT 500",
    ).all<CustomRow>();
    return json({
      questions: results.map((row) => ({
        id: row.id,
        question: row.question,
        answer: row.answer,
        wrong: [row.wrong_1, row.wrong_2, row.wrong_3],
        authorName: row.author_name,
      })),
    });
  }

  if (pathname === "/api/admin/quiz-questions" && method === "POST") {
    const body = await readJson(request);
    const question = str(body?.question, 300);
    const answer = str(body?.answer, 200);
    const wrong = Array.isArray(body?.wrong) ? body.wrong.map((w) => str(w, 200)) : [];
    if (!question || question.length < 8) return fail("Write the question (at least 8 characters).");
    if (!answer) return fail("Add the correct answer.");
    if (wrong.length !== 3 || wrong.some((w) => !w)) return fail("Add three wrong answers.");
    const choices = [answer, ...(wrong as string[])].map((c) => c.toLowerCase());
    if (new Set(choices).size !== 4) return fail("Each answer must be different.");
    await env.DB.prepare(
      "INSERT INTO quiz_custom_questions (id, question, answer, wrong_1, wrong_2, wrong_3, author_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    )
      .bind(crypto.randomUUID(), question, answer, wrong[0], wrong[1], wrong[2], authorName, new Date().toISOString())
      .run();
    return json({ ok: true }, 201);
  }

  const match = pathname.match(/^\/api\/admin\/quiz-questions\/([0-9a-f-]{36})$/);
  if (match && method === "DELETE") {
    await env.DB.prepare("DELETE FROM quiz_custom_questions WHERE id = ?").bind(match[1]).run();
    return json({ ok: true });
  }

  return null;
}
