"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { displayText } from "@/lib/display-text";

type BankQuestion = { q: string; a: string; o: string[] };

type RoundItem = { question: BankQuestion; choices: string[] };

type Stage = "intro" | "playing" | "finished";

type SaveState = "saving" | "saved" | "failed";
type QuizResult = {
  roundId: string;
  fullName: string;
  score: number;
  total: number;
  secondsUsed: number;
  timedOut: boolean;
};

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
  const [nameError, setNameError] = useState<string | null>(null);

  const [stage, setStage] = useState<Stage>("intro");
  const [round, setRound] = useState<RoundItem[]>([]);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [startedAt, setStartedAt] = useState(0);
  const [now, setNow] = useState(0);
  const [summary, setSummary] = useState<{ answered: number; result: QuizResult } | null>(null);
  const [save, setSave] = useState<SaveState>("saving");
  const finished = useRef(false);
  const sending = useRef(false);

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

  async function sendResult(result: QuizResult) {
    if (sending.current) return;
    sending.current = true;
    setSave("saving");

    try {
      await api("/api/quiz/results", { body: result });
      setSave("saved");
    } catch {
      setSave("failed");
    } finally {
      sending.current = false;
    }
  }

  function finish(timedOut: boolean) {
    if (finished.current) return;
    finished.current = true;

    const result: QuizResult = {
      roundId: crypto.randomUUID(),
      fullName: name,
      score,
      total: round.length,
      secondsUsed: Math.min(ROUND_SECONDS, Math.max(0, Math.round((Date.now() - startedAt) / 1000))),
      timedOut,
    };
    setSummary({ answered: index + (picked !== null ? 1 : 0), result });
    setStage("finished");
    void sendResult(result);
  }

  // The round ends when the 30 minutes are up.
  useEffect(() => {
    if (stage === "playing" && now >= deadline) finish(true);
    // finish reads the latest round state, so it runs on each tick while playing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, now, deadline]);

  const startRound = () => {
    if (!bank) return;
    const fullName = name.trim();
    if (fullName.length < 2) {
      setNameError("Please enter your full name.");
      return;
    }

    const start = Date.now();
    finished.current = false;
    setName(fullName);
    setSummary(null);
    setRound(buildRound(bank));
    setIndex(0);
    setPicked(null);
    setScore(0);
    setStartedAt(start);
    setNow(start);
    setNameError(null);
    setStage("playing");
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
      <form
        className="quiz-card quiz-intro"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          startRound();
        }}
      >
        <p>
          Answer {ROUND_SIZE} questions in 30 minutes. Each round uses different questions, and the answers are shuffled.
        </p>
        <div className="field">
          <label htmlFor="quiz-name">Full name</label>
          <input
            id="quiz-name"
            name="name"
            autoComplete="name"
            maxLength={60}
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={nameError ? true : undefined}
            aria-describedby={nameError ? "quiz-sharing-note quiz-name-error" : "quiz-sharing-note"}
          />
          {nameError && <span id="quiz-name-error" className="quiz-error" role="alert">{nameError}</span>}
          <p className="fine" id="quiz-sharing-note">
            Your name and score are shared with church teachers when the round ends.
          </p>
        </div>
        <button type="submit" className="btn btn-primary">
          Start round
        </button>
      </form>
    );
  }

  if (stage === "finished" && summary) {
    const { result, answered } = summary;
    return (
      <div className="quiz-card quiz-intro">
        <p className="quiz-score" aria-live="polite">
          You got {result.score} of {result.total}.
        </p>
        {result.timedOut && (
          <p>Time is up. You answered {answered} of {result.total} questions.</p>
        )}
        <p className="fine" role="status">
          {save === "saving" && "Sending your score…"}
          {save === "saved" && "Your score was shared with your church’s teachers."}
          {save === "failed" && "Your score could not be shared. Try sending it again."}
        </p>
        <div className="btn-row">
          {save === "failed" && (
            <button type="button" className="btn btn-ghost" onClick={() => void sendResult(result)}>
              Retry sending score
            </button>
          )}
          <button type="button" className="btn btn-primary" onClick={() => setStage("intro")} disabled={save === "saving"}>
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

      <h2 className="quiz-question">{displayText(question.q)}</h2>

      <div className="quiz-options">
        {choices.map((choice) => {
          const correct = choice === question.a;
          const chosen = picked === choice;
          const className = ["quiz-option", answered && correct ? "is-correct" : "", chosen && !correct ? "is-wrong" : ""]
            .filter(Boolean)
            .join(" ");
          return (
            <button key={choice} type="button" className={className} onClick={() => choose(choice)} disabled={answered}>
              {displayText(choice)}
            </button>
          );
        })}
      </div>

      <div className="quiz-footer">
        <p className="quiz-feedback" role="status">
          {answered && (picked === question.a ? "Correct." : `Not quite. The answer is ${displayText(question.a)}.`)}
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
