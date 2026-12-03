"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { api } from "@/lib/api";

type BankQuestion = { q: string; a: string; o: string[] };

type RoundItem = { question: BankQuestion; choices: string[] };

type Stage = "intro" | "playing" | "finished";

type SaveState = "saving" | "saved" | "failed";

const ROUND_SIZE = 50;
const ROUND_SECONDS = 30 * 60;
const RECENT_KEY = "efbc-quiz-recent";

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function loadRecent(): string[] {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(RECENT_KEY) || "[]");
    return Array.isArray(saved) ? saved.filter((q): q is string => typeof q === "string") : [];
  } catch {
    return [];
  }
}

// Prefer questions the browser has not used recently, so repeat rounds feel fresh.
function buildRound(bank: BankQuestion[]): RoundItem[] {
  const previous = loadRecent();
  const recent = new Set(previous);
  let pool = bank.filter((item) => !recent.has(item.q));
  if (pool.length < ROUND_SIZE) pool = bank;
  const picked = shuffle(pool).slice(0, ROUND_SIZE);
  try {
    const keep = Math.max(0, bank.length - ROUND_SIZE);
    window.localStorage.setItem(RECENT_KEY, JSON.stringify([...picked.map((item) => item.q), ...previous].slice(0, keep)));
  } catch {
    // Storage can be unavailable; questions will still be random.
  }
  return picked.map((item) => ({ question: item, choices: shuffle([item.a, ...item.o]) }));
}

function clock(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = String(seconds % 60).padStart(2, "0");
  return `${m}:${s}`;
}

export function BibleQuiz() {
  const [bank, setBank] = useState<BankQuestion[] | null>(null);
  const [failed, setFailed] = useState(false);

  const [name, setName] = useState("");
  const [consent, setConsent] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);

  const [stage, setStage] = useState<Stage>("intro");
  const [round, setRound] = useState<RoundItem[]>([]);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [startedAt, setStartedAt] = useState(0);
  const [now, setNow] = useState(0);
  const [summary, setSummary] = useState({ answered: 0, seconds: 0, timedOut: false });
  const [save, setSave] = useState<SaveState>("saving");

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/data/quiz-bank.json").then((response) => {
        if (!response.ok) throw new Error("Quiz questions could not be loaded");
        return response.json() as Promise<{ questions: BankQuestion[] }>;
      }),
      // Questions written by teachers. If they cannot be loaded, the round still works with the bank.
      api<{ questions: BankQuestion[] }>("/api/quiz/questions").catch(() => ({ questions: [] as BankQuestion[] })),
    ])
      .then(([base, extra]) => {
        if (active) setBank([...base.questions, ...extra.questions]);
      })
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, []);

  const deadline = startedAt + ROUND_SECONDS * 1000;
  const remaining = stage === "playing" ? Math.max(0, Math.ceil((deadline - now) / 1000)) : ROUND_SECONDS;

  // Tick once a second while a round is running.
  useEffect(() => {
    if (stage !== "playing") return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [stage]);

  function finish(timedOut: boolean) {
    const answered = index + (picked !== null ? 1 : 0);
    const seconds = Math.min(ROUND_SECONDS, Math.max(0, Math.round((Date.now() - startedAt) / 1000)));
    setSummary({ answered, seconds, timedOut });
    setStage("finished");
    setSave("saving");
    api("/api/quiz/results", {
      body: { fullName: name.trim(), score, total: round.length, secondsUsed: seconds, timedOut },
    })
      .then(() => setSave("saved"))
      .catch(() => setSave("failed"));
  }

  // The round ends when the 30 minutes are up.
  useEffect(() => {
    if (stage === "playing" && now >= deadline) finish(true);
    // finish reads the latest round state, so it runs on each tick while playing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, now, deadline]);

  const startRound = () => {
    if (!bank) return;
    const start = Date.now();
    setRound(buildRound(bank));
    setIndex(0);
    setPicked(null);
    setScore(0);
    setStartedAt(start);
    setNow(start);
    setStage("playing");
  };

  const begin = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (name.trim().length < 2) {
      setNameError("Please enter your full name.");
      return;
    }
    setNameError(null);
    startRound();
  };

  if (failed) {
    return (
      <div className="empty">
        <h3>The quiz could not be loaded</h3>
        <p>Please refresh the page and try again.</p>
      </div>
    );
  }

  if (!bank) {
    return <p className="quiz-status">Loading questions…</p>;
  }

  if (stage === "intro") {
    return (
      <form className="quiz-card quiz-intro" onSubmit={begin} noValidate>
        <p>
          Answer {ROUND_SIZE} questions in 30 minutes. Each round uses different questions, and the answers are shuffled.
        </p>
        <div className="quiz-form">
          <div className="field">
            <label htmlFor="quiz-name">Full name</label>
            <input
              id="quiz-name"
              name="name"
              autoComplete="name"
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={nameError ? true : undefined}
              aria-describedby={nameError ? "quiz-name-error" : undefined}
            />
            {nameError && (
              <span id="quiz-name-error" className="quiz-error" role="alert">
                {nameError}
              </span>
            )}
          </div>
          <label className="quiz-consent">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span>
              I am an adult, or a parent or guardian has given permission for me to take this quiz. I agree that my name
              and scores can be saved for my church&rsquo;s teachers.
            </span>
          </label>
          {!consent && nameError === null && (
            <span className="fine">Please tick the box above to start.</span>
          )}
        </div>
        <button type="submit" className="btn btn-primary" disabled={!consent}>
          Start round
        </button>
      </form>
    );
  }

  if (stage === "finished") {
    const total = round.length;
    return (
      <div className="quiz-card quiz-intro">
        <p className="quiz-score" aria-live="polite">
          You got {score} of {total}.
        </p>
        {summary.timedOut && (
          <p>Time is up. You answered {summary.answered} of {total} questions.</p>
        )}
        <p className="fine">
          {save === "saving" && "Saving your score…"}
          {save === "saved" && `Your score has been saved for ${name.trim()}.`}
          {save === "failed" && "Your score could not be saved. Please let your teacher know your score."}
        </p>
        <div className="btn-row">
          <button type="button" className="btn btn-primary" onClick={startRound}>
            Play another round
          </button>
          <Link href="/bible/" className="btn btn-ghost">
            Read the Bible
          </Link>
        </div>
      </div>
    );
  }

  const current = round[index];
  const { question, choices } = current;
  const answered = picked !== null;
  const isLast = index + 1 === round.length;
  const low = remaining <= 300;

  const choose = (choice: string) => {
    if (answered) return;
    setPicked(choice);
    if (choice === question.a) setScore((value) => value + 1);
  };

  const advance = () => {
    if (isLast) {
      finish(false);
      return;
    }
    setIndex((value) => value + 1);
    setPicked(null);
  };

  return (
    <div className="quiz-card">
      <div className="quiz-progress">
        <div className="quiz-progress-row">
          <span>
            Question {index + 1} of {round.length}
          </span>
          <span className={`quiz-timer${low ? " is-low" : ""}`} aria-label={`Time left ${clock(remaining)}`}>
            {clock(remaining)} left
          </span>
        </div>
        <div className="quiz-bar" aria-hidden="true">
          <span style={{ width: `${((index + (answered ? 1 : 0)) / round.length) * 100}%` }} />
        </div>
      </div>

      <h2 className="quiz-question">{question.q}</h2>

      <div className="quiz-options">
        {choices.map((choice) => {
          const correct = choice === question.a;
          const chosen = picked === choice;
          const className = ["quiz-option", answered && correct ? "is-correct" : "", chosen && !correct ? "is-wrong" : ""]
            .filter(Boolean)
            .join(" ");
          return (
            <button key={choice} type="button" className={className} onClick={() => choose(choice)} disabled={answered}>
              {choice}
            </button>
          );
        })}
      </div>

      <div className="quiz-footer">
        <p className="quiz-feedback" role="status">
          {answered && (picked === question.a ? "Correct." : `Not quite. The answer is ${question.a}.`)}
        </p>
        {answered && (
          <button type="button" className="btn btn-primary" onClick={advance}>
            {isLast ? "See your score" : "Next question"}
          </button>
        )}
      </div>
    </div>
  );
}
