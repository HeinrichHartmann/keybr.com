// Fork addition (not in upstream): the lesson length as a number of words,
// replacing upstream's "add words to lessons" character count
// (`lessonProps.length`). See docs/fork.md.
import { numberProp } from "@keybr/settings";

const step = 5;
const count = numberProp("lesson.wordsPerLesson", 20, {
  min: step,
  max: 50,
});

const snap = (value: number) => Math.round(value / step) * step;

export const wordsPerLessonProp = {
  ...count,
  step,
  fromJson(value: unknown, fallback?: number) {
    return snap(count.fromJson(value, fallback));
  },
  toJson(value: number) {
    return count.toJson(snap(value));
  },
};
