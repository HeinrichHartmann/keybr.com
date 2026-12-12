// Fork test (not in upstream): lesson length as a number of words.
import { test } from "node:test";
import { Settings } from "@keybr/settings";
import { equal } from "rich-assert";
import { wordsPerLessonProp } from "../words-per-lesson.ts";
import { generateFragment } from "./fragment.ts";

test("lesson has the configured number of words", () => {
  const settings = new Settings().set(wordsPerLessonProp, 5);
  const words = ["alpha", "be", "gamma", "delta"];
  let i = 0;
  equal(
    generateFragment(settings, () => words[i++ % words.length]),
    "alpha be gamma delta alpha",
  );
});

test("saved lesson lengths snap to the nearest supported size", () => {
  for (const [saved, expected] of [
    [1, 5],
    [23, 25],
    [100, 50],
  ]) {
    const settings = new Settings({ [wordsPerLessonProp.key]: saved });
    equal(generateFragment(settings, () => "x").split(" ").length, expected);
  }
});

test("repeated words count as words", () => {
  const settings = new Settings().set(wordsPerLessonProp, 5);
  let i = 0;
  equal(
    generateFragment(settings, () => ["ab", "cd"][i++ % 2], { repeatWords: 2 }),
    "ab ab cd cd ab",
  );
});

test("default is 20 words", () => {
  equal(
    generateFragment(new Settings(), () => "x"),
    Array(20).fill("x").join(" "),
  );
});
