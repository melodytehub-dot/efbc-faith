"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type BankQuestion = {
  t: "book" | "chapter" | "next" | "count";
  v?: string;
  b?: string;
  a: string;
  o: string[];
};

type RoundItem = { question: BankQuestion; choices: string[] };

const ROUND_SIZE = 20;
const RECENT_KEY = "efbc-quiz-recent";

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function loadRecent(): number[] {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(RECENT_KEY) || "[]");
    return Array.isArray(saved) ? saved.filter((n): n is number => Number.isInteger(n)) : [];
  } catch {
    return [];
  }
}

// Prefer questions the browser has not used recently, so repeat rounds feel fresh.
function buildRound(bank: BankQuestion[]): RoundItem[] {
  const previous = loadRecent();
  const recent = new Set(previous);
  let pool = bank.map((_, i) => i).filter((i) => !recent.has(i));
  if (pool.length < ROUND_SIZE) pool = bank.map((_, i) => i);
  const picked = shuffle(pool).slice(0, ROUND_SIZE);
  try {
    window.localStorage.setItem(RECENT_KEY, JSON.stringify([...picked, ...previous].slice(0, 800)));
  } catch {
    // Storage can be unavailable; questions will still be random.
  }
  return picked.map((i) => ({
    question: bank[i],
    choices: shuffle([bank[i].a, ...bank[i].o]),
  }));
}

function promptFor(question: BankQuestion): string {
  switch (question.t) {
    case "book":
      return "Which book of the Bible is this verse from?";
    case "chapter":
      return `Which chapter of ${question.b} is this verse from?`;
    case "next":
      return `Which book comes right after ${question.b}?`;
    case "count":
      return `How many chapters does ${question.b} have?`;
  }
}

export function BibleQuiz() {
  const [bank, setBank] = useState<BankQuestion[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [round, setRound] = useState<RoundItem[] | null>(null);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/data/quiz-bank.json")
      .then((response) => {
        if (!response.ok) throw new Error("Quiz questions could not be loaded");
        return response.json() as Promise<{ questions: BankQuestion[] }>;
      })
      .then((data) => active && setBank(data.questions))
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, []);

  const startRound = () => {
    if (!bank) return;
    setRound(buildRound(bank));
    setIndex(0);
    setPicked(null);
    setScore(0);
    setFinished(false);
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

  if (!round) {
    return (
      <div className="quiz-card quiz-intro">
        <p>
          Answer {ROUND_SIZE} questions, one at a time. Each round uses different questions and answers are
          shuffled.
        </p>
        <button type="button" className="btn btn-primary" onClick={startRound}>
          Start round
        </button>
      </div>
    );
  }

  if (finished) {
    return (
      <div className="quiz-card quiz-intro">
        <p className="quiz-score" aria-live="polite">
          You got {score} of {round.length}.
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

  const choose = (choice: string) => {
    if (answered) return;
    setPicked(choice);
    if (choice === question.a) setScore((value) => value + 1);
  };

  const advance = () => {
    if (isLast) {
      setFinished(true);
      return;
    }
    setIndex((value) => value + 1);
    setPicked(null);
  };

  return (
    <div className="quiz-card">
      <div className="quiz-progress">
        <span>
          Question {index + 1} of {round.length}
        </span>
        <div className="quiz-bar" aria-hidden="true">
          <span style={{ width: `${((index + (answered ? 1 : 0)) / round.length) * 100}%` }} />
        </div>
      </div>

      {question.v && <blockquote className="quiz-verse" lang="cnh">{question.v}</blockquote>}
      <h2 className="quiz-question">{promptFor(question)}</h2>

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
