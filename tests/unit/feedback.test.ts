import { describe, expect, it } from "vitest";
import { review } from "@/lib/feedback";
import { lessonFor } from "@/lib/practice";

const corrections = (text: string) =>
  review(text, lessonFor(1), 2, false)
    .filter((note) => note.tag)
    .map((note) => note.corrected);

describe("rule-based grammar review", () => {
  it.each([
    ["I didn't wanted to stop.", "didn’t want"],
    ["I didn’t knew the answer.", "didn’t know"], // curly apostrophe, as phones type it
    ["She don’t like it.", "She doesn’t"],
    ["Yesterday I have fixed the form.", "Yesterday I fixed"],
    ["It depends of the review.", "depends on"],
    ["Please explain me the root cause.", "explain the … to me"],
    ["I have stuck in traffic.", "I got stuck"],
    ["I made a homework yesterday.", "did homework"],
  ])("corrects %s", (text, expected) => {
    expect(corrections(text)).toContain(expected);
  });

  // Correcting right sentences teaches mistakes, so these matter most.
  it.each([
    "I have stuck to the plan since May.",
    "They have stuck notes on the wall.",
    "I made a homework planner.",
    "He worked as a software engineer.",
    "It depends on the review.",
    "Could you explain the problem to me?",
  ])("leaves correct English alone: %s", (text) => {
    expect(corrections(text)).toEqual([]);
  });
});
