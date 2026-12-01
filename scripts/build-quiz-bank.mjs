// Builds public/data/quiz-bank.json from public/data/bible-cnh.json.
// Run with: node scripts/build-quiz-bank.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const bible = JSON.parse(readFileSync(join(root, "public/data/bible-cnh.json"), "utf8"));
const books = bible.books;

// Small seeded generator so the bank is the same every time the script runs.
let seed = 20261201;
const random = () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const shuffle = (items) => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};
const pick = (items, count) => shuffle(items).slice(0, count);

// Verses with a readable length, one entry per distinct text.
const verses = [];
const seenText = new Set();
books.forEach((book, bookIndex) => {
  book.chapters.forEach((chapter, chapterIndex) => {
    chapter.forEach((raw) => {
      const text = String(raw).replace(/\s+/g, " ").trim();
      if (text.length < 50 || text.length > 230 || seenText.has(text)) return;
      seenText.add(text);
      verses.push({ text, bookIndex, chapter: chapterIndex + 1 });
    });
  });
});

const bookName = (i) => books[i].name;
const usedVerses = new Set();
const takeVerses = (count, filter = () => true) => {
  const out = [];
  for (const verse of shuffle(verses)) {
    if (out.length === count) break;
    if (usedVerses.has(verse.text) || !filter(verse)) continue;
    usedVerses.add(verse.text);
    out.push(verse);
  }
  if (out.length < count) throw new Error(`Only found ${out.length} of ${count} verses`);
  return out;
};

const questions = [];

// 1. Which book is this verse from?
for (const verse of takeVerses(500)) {
  const wrong = pick(
    books.map((_, i) => i).filter((i) => i !== verse.bookIndex),
    3,
  ).map(bookName);
  questions.push({ t: "book", v: verse.text, a: bookName(verse.bookIndex), o: wrong });
}

// 2. Which chapter of the book is this verse from? Wrong answers are nearby chapters.
for (const verse of takeVerses(369, (v) => books[v.bookIndex].chapters.length >= 4)) {
  const total = books[verse.bookIndex].chapters.length;
  const nearby = [];
  for (let c = 1; c <= total; c++) if (c !== verse.chapter) nearby.push(c);
  nearby.sort((x, y) => Math.abs(x - verse.chapter) - Math.abs(y - verse.chapter));
  const wrong = pick(nearby.slice(0, 8), 3).map(String);
  questions.push({ t: "chapter", v: verse.text, b: bookName(verse.bookIndex), a: String(verse.chapter), o: wrong });
}

// 3. Which book comes right after this one?
for (let i = 0; i < books.length - 1; i++) {
  const wrong = pick(
    books.map((_, j) => j).filter((j) => j !== i && j !== i + 1),
    3,
  ).map(bookName);
  questions.push({ t: "next", b: bookName(i), a: bookName(i + 1), o: wrong });
}

// 4. How many chapters does this book have?
for (let i = 0; i < books.length; i++) {
  const total = books[i].chapters.length;
  const offsets = [];
  for (let d = 1; d <= 6; d++) offsets.push(total - d, total + d);
  const wrong = pick(
    offsets.filter((n) => n >= 1),
    3,
  ).map(String);
  questions.push({ t: "count", b: bookName(i), a: String(total), o: wrong });
}

const unique = new Set(questions.map((q) => JSON.stringify([q.t, q.v ?? q.b, q.a])));
if (unique.size !== questions.length) throw new Error("Duplicate questions were generated");

writeFileSync(join(root, "public/data/quiz-bank.json"), JSON.stringify({ questions }));
console.log(`Wrote ${questions.length} questions.`);
