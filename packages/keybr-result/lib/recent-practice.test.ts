import { test } from "node:test";
import { deepEqual } from "rich-assert";
import { comparableLessons, type PracticeSample } from "./recent-practice.tsx";

test("comparison uses the previous ten matching lessons, never the latest or a mixed attempt", () => {
  const sample: PracticeSample = {
    timeStamp: 1,
    layout: "en-us",
    mode: "guided",
    rules: "normal",
    accuracy: 1,
    speed: 150,
    wordRetries: 0,
    lessonRetries: 0,
  };
  const comparable = Array.from({ length: 12 }, (_, i) => ({
    ...sample,
    speed: 100 + i,
  }));
  const history = [
    ...comparable,
    { ...sample, mode: "books" },
    { ...sample, layout: "de" },
    { ...sample, rules: "retry" },
    { ...sample, rules: null },
    sample,
  ];
  deepEqual(comparableLessons(history, sample), comparable.slice(-10));
  deepEqual(comparableLessons(history, history.at(-2)!), []);
});
