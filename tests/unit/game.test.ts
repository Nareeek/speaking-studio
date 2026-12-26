import { readFile } from "node:fs/promises";
import { beforeAll, describe, expect, it } from "vitest";
import { day, lessons, rateCard } from "@/lib/game";

let reviewDays: (successes: number, rating: number) => number;
beforeAll(async () => {
  const bytes = await readFile("public/engine/progression.wasm");
  const compiled = await WebAssembly.compile(new Uint8Array(bytes));
  const instance = await WebAssembly.instantiate(compiled);
  reviewDays = instance.exports.review_days as typeof reviewDays;
});

describe("flashcard scheduling", () => {
  const today = "2026-12-26";

  it("does not lengthen the interval when a card is repeated early", () => {
    const first = rateCard(undefined, 3, today, reviewDays);
    expect(first.card).toEqual({ due: day(today, 2), count: 1 });
    const again = rateCard(first.card, 3, today, reviewDays);
    expect(again).toEqual({ card: first.card, days: 0, scheduled: false });
  });

  it("grows the interval when a card is recalled on its due date", () => {
    const card = { due: today, count: 1 };
    expect(rateCard(card, 2, today, reviewDays).card).toEqual({
      due: day(today, 3),
      count: 2,
    });
  });

  it("resets a forgotten card even before its due date", () => {
    const card = { due: day(today, 30), count: 4 };
    expect(rateCard(card, 0, today, reviewDays).card).toEqual({
      due: today,
      count: 0,
    });
  });
});

describe("lesson content", () => {
  it.each(lessons.map((unit) => [unit.id, unit] as const))(
    "lesson %i has everything the quest screen needs",
    (_, unit) => {
      expect(unit.contrast).toMatch(/“[^”]+” → “[^”]+”/);
      expect(unit.choices[unit.correct]).toBeTruthy();
      expect(unit.cards).toHaveLength(4);
      expect(new Set(unit.build).size).toBe(unit.build.length);
    },
  );
});
