import { z } from "zod";
import lessons from "./lessons.json";
import { yerevanDate } from "./practice";
export { lessons };
export type Unit = (typeof lessons)[number];
export const runSchema = z.object({
  id: z.string().uuid(),
  unit: z.number().int().min(1).max(12),
  date: z.string().date(),
  text: z.string().min(12).max(5000),
  errors: z.array(z.string().max(80)).max(12),
  seconds: z.number().min(0).max(600),
  quiet: z.number().min(-1).max(100),
  media: z.enum(["audio", "video", "none"]),
});
export const profileSchema = z.object({
  hero: z.enum(["guide", "explorer", "storyteller"]),
  name: z.string().trim().min(1).max(26),
  color: z.enum(["Amber", "Jade", "Violet"]),
  cards: z.record(
    z.string().regex(/^\d+-\d+$/),
    z.object({
      due: z.string().date(),
      count: z.number().int().min(0).max(9999),
    }),
  ),
});
export type Run = z.infer<typeof runSchema>;
export type Profile = z.infer<typeof profileSchema>;
export type Game = Profile & { runs: Run[] };
export const fresh: Game = {
  name: "Explorer",
  hero: "explorer",
  color: "Amber",
  cards: {},
  runs: [],
};
export function day(date: string, offset: number) {
  return new Date(Date.parse(date + "T12:00:00Z") + offset * 86400000)
    .toISOString()
    .slice(0, 10);
}
export function streak(runs: Run[]) {
  const dates = new Set(runs.map((r) => r.date));
  let d = yerevanDate(),
    n = 0;
  if (!dates.has(d)) d = day(d, -1);
  while (dates.has(d)) {
    n++;
    d = day(d, -1);
  }
  return n;
}
type CardState = Game["cards"][string];
/**
 * Applies a flashcard rating (0 again, 1 hard, 2 good, 3 easy).
 * The interval only grows when a card is recalled on or after its due date.
 * Early reviews are extra practice: without this check, repeating a card in one
 * sitting pushed its next review out to 120 days with no evidence of retention.
 * "Again" always resets the card, because forgetting is evidence at any time.
 * An early "Hard" steps back one interval, because struggling is evidence too.
 * It can only bring the review closer, never push it away.
 */
export function rateCard(
  previous: CardState | undefined,
  rating: number,
  today: string,
  reviewDays: (successes: number, rating: number) => number,
): { card: CardState; days: number; scheduled: boolean } {
  if (previous && rating > 0 && previous.due > today) {
    const count = Math.max(previous.count - 1, 1),
      days = reviewDays(count - 1, 1),
      due = day(today, days);
    return rating === 1 && due < previous.due
      ? { card: { due, count }, days, scheduled: true }
      : { card: previous, days: 0, scheduled: false };
  }
  const successes = previous?.count ?? 0,
    days = reviewDays(successes, rating);
  return {
    card: { due: day(today, days), count: rating ? successes + 1 : 0 },
    days,
    scheduled: true,
  };
}
export type Engine = Record<string, (...args: number[]) => number>;
export async function loadEngine() {
  const parts = await Promise.all(
    ["progression", "rival"].map(async (name) => {
      const r = await fetch("/engine/" + name + ".wasm");
      const mod = await WebAssembly.instantiate(await WebAssembly.compile(await r.arrayBuffer()), {});
      return mod.exports;
    }),
  );
  return Object.assign({}, ...parts) as Engine;
}
export function cardsFor(game: Game) {
  return lessons
    .slice(0, new Set(game.runs.map((r) => r.unit)).size + 1)
    .flatMap((u) => {
      const cards = u.cards.map((card, i) => ({
        ...card,
        key: u.id + "-" + i,
        audio: "/audio/lesson-" + u.id + "-card-" + i + ".mp3",
      }));
      if (game.runs.some((r) => r.unit === u.id && r.errors.length))
        cards.unshift({
          key: u.id + "-9",
          front: "Correct this sentence: " + u.contrast.split(" → ")[0],
          back: u.contrast.split(" → ")[1],
          example: u.listen,
          audio: "/audio/lesson-" + u.id + ".mp3",
        });
      return cards;
    });
}
export function dbLocal<T>(key: string, value?: unknown): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("studio-journey", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("local");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result,
        tx = db.transaction(
          "local",
          value === undefined ? "readonly" : "readwrite",
        ),
        store = tx.objectStore("local");
      const q = value === undefined ? store.get(key) : store.put(value, key);
      tx.oncomplete = () => {
        db.close();
        resolve(q.result);
      };
      tx.onabort = () => reject(tx.error);
    };
  });
}
