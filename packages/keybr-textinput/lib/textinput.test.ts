import { test } from "node:test";
import { toCodePoints } from "@keybr/unicode";
import { deepEqual, equal, isFalse, isTrue, throws } from "rich-assert";
import { Attr } from "./chars.ts";
import { Histogram } from "./histogram.ts";
import { HardMode, textInputSettings } from "./settings.ts";
import { makeStats } from "./stats.ts";
import { Feedback, TextInput } from "./textinput.ts";

const A = /* "a" */ 0x0061;
const B = /* "b" */ 0x0062;
const C = /* "c" */ 0x0063;
const D = /* "d" */ 0x0064;
const X = /* "x" */ 0x0078;
const Space = /* SPACE */ 0x0020;

test("word retry commits separators, rejects early spaces and scores every attempt", () => {
  const input = new TextInput("ab cd, x", textInputSettings);
  let time = 0;
  const type = (text: string) => {
    for (const cp of toCodePoints(text)) input.appendChar(++time, cp, 1);
  };
  type("ab ");
  input.setMatching({ hardMode: HardMode.Word, skipPunctuation: false });
  type("c ");
  equal(input.pos, 3);
  deepEqual(
    input.chars.slice(3, 6).map((c) => c.attrs),
    [Attr.Cursor | Attr.Retry, Attr.Retry, Attr.Retry],
  );
  type("c");
  isFalse(input.chars.some((c) => Boolean(c.attrs & Attr.Retry)));
  type("d,x");
  equal(input.pos, 3);
  type("cd, x");
  isTrue(input.completed);
  const stats = makeStats(input.steps);
  equal(stats.errors, 2);
  equal(stats.time, time - 1);
  equal(stats.length, time);
});

test("lesson retry rewinds the same text and respects relaxed matching", () => {
  const input = new TextInput("A, b", textInputSettings);
  input.setMatching({
    hardMode: HardMode.Lesson,
    skipPunctuation: true,
    lowerCase: (s) => s.toLowerCase(),
  });
  for (const cp of toCodePoints("a ")) input.appendChar(1, cp, 1);
  equal(input.appendChar(1, X, 1), Feedback.Retry);
  equal(input.pos, 0);
  equal(input.lines.text, "A, b");
  equal(input.chars[3].attrs, Attr.Retry);
  for (const cp of toCodePoints("a b")) input.appendChar(2, cp, 1);
  isTrue(input.completed);
  equal(makeStats(input.steps).errors, 1);
});

test("the band follows required characters while skipped source text is revealed behind the cursor", () => {
  const source = "a, (one (two)) b!";
  const input = new TextInput(source, {
    stopOnError: true,
    forgiveErrors: false,
    spaceSkipsWords: false,
  });
  input.setMatching({ skipPunctuation: true });
  deepEqual(input.focusPrompt, { text: "a b", position: 0 });
  input.appendChar(1, A, 10);
  deepEqual(input.focusPrompt, { text: "a b", position: 1 });
  equal(input.chars[0].attrs, Attr.Hit);
  isTrue(
    input.chars.slice(1, input.pos).every((c) => c.attrs === Attr.Revealed),
  );
  equal(input.chars[input.pos].attrs, Attr.Cursor);
  equal(input.chars.at(-1)?.attrs, Attr.Normal);
  input.appendChar(2, Space, 10);
  deepEqual(input.focusPrompt, { text: "a b", position: 2 });
  input.setMatching({ skipPunctuation: false });
  deepEqual(input.focusPrompt, { text: source, position: source.indexOf("b") });
  equal(input.steps.length, 2);
});

test("matching keeps the passage intact and scores only typed punctuation", () => {
  for (const typed of ['"hello," 2', "Hello 2"]) {
    const text = new TextInput('"Hello," 2!', {
      stopOnError: true,
      forgiveErrors: false,
      spaceSkipsWords: false,
    });
    text.setMatching({
      skipPunctuation: true,
      lowerCase: (s) => s.toLowerCase(),
    });
    equal(text.pos, 1);
    for (const [i, cp] of [...toCodePoints(typed)].entries()) {
      equal(text.appendChar(i, cp, 10), Feedback.Succeeded);
    }
    isTrue(text.completed);
    equal(text.steps.length, typed.length);
    equal(text.lines.text, '"Hello," 2!');
    equal(
      String.fromCodePoint(...text.chars.map((c) => c.codePoint)),
      text.lines.text,
    );
    deepEqual(text.pendingPunctuation, [33]);
  }
});

test("changing matching rules keeps progress and still rejects unrelated input", () => {
  const text = new TextInput("a,Bc", {
    stopOnError: true,
    forgiveErrors: false,
    spaceSkipsWords: false,
  });

  equal(text.appendChar(1, A, 1), Feedback.Succeeded);
  text.setMatching({
    skipPunctuation: true,
    lowerCase: (s) => s.toLowerCase(),
  });
  equal(text.pos, 2);
  equal(text.appendChar(2, B, 1), Feedback.Succeeded);
  equal(text.appendChar(3, 67, 1), Feedback.Failed);
  equal(text.appendChar(4, C, 1), Feedback.Recovered);
  isTrue(text.completed);
});

test("skip balanced asides without extra spaces, accidental matches or scored steps", () => {
  for (const [source, typed] of [
    ["(Start) Mara (the tempter) will (end).", "Mara will"],
    ["Mara (one (nested) note), (another) will.", "Mara, will"],
    ["ab(cd)cd", "abcd"],
    ["a (unclosed note", "a unclosed note"],
    ["(whole passage)", " "],
  ]) {
    const text = new TextInput(source, {
      stopOnError: true,
      forgiveErrors: false,
      spaceSkipsWords: false,
    });
    text.setMatching({ skipPunctuation: true });
    for (const cp of toCodePoints(typed))
      equal(text.appendChar(100, cp, 10), Feedback.Succeeded);
    isTrue(text.completed);
    equal(text.lines.text, source);
    equal(text.steps.length, typed.trim() ? typed.length : 0);
  }
});

test("allow empty text", () => {
  const textInput = new TextInput("", {
    stopOnError: true,
    forgiveErrors: true,
    spaceSkipsWords: true,
  });

  equal(textInput.length, 0);
  equal(textInput.pos, 0);
  isTrue(textInput.completed);
  throws(() => {
    textInput.appendChar(100, A, 100);
  });
  throws(() => {
    textInput.appendChar(100, Space, 100);
  });
  deepEqual(makeStats(textInput.steps), {
    time: 0,
    speed: 0,
    length: 0,
    errors: 0,
    accuracy: 0.0,
    histogram: new Histogram([]),
  });
});

test("advance to completion", () => {
  const textInput = new TextInput("abcd", {
    stopOnError: true,
    forgiveErrors: true,
    spaceSkipsWords: true,
  });

  equal(showSteps(textInput), "");
  equal(showChars(textInput), "[a]|b|c|d");
  equal(textInput.length, 4);
  equal(textInput.pos, 0);
  isFalse(textInput.completed);

  equal(textInput.appendChar(100, A, 101), Feedback.Succeeded);
  equal(showSteps(textInput), "a,100,101");
  equal(showChars(textInput), "a|[b]|c|d");
  equal(textInput.length, 4);
  equal(textInput.pos, 1);
  isFalse(textInput.completed);

  equal(textInput.appendChar(200, B, 102), Feedback.Succeeded);
  equal(showSteps(textInput), "a,100,101|b,200,102");
  equal(showChars(textInput), "a|b|[c]|d");
  equal(textInput.length, 4);
  equal(textInput.pos, 2);
  isFalse(textInput.completed);

  equal(textInput.appendChar(300, C, 103), Feedback.Succeeded);
  equal(showSteps(textInput), "a,100,101|b,200,102|c,300,103");
  equal(showChars(textInput), "a|b|c|[d]");
  equal(textInput.length, 4);
  equal(textInput.pos, 3);
  isFalse(textInput.completed);

  equal(textInput.appendChar(400, D, 104), Feedback.Succeeded);
  equal(showSteps(textInput), "a,100,101|b,200,102|c,300,103|d,400,104");
  equal(showChars(textInput), "a|b|c|d");
  equal(textInput.length, 4);
  equal(textInput.pos, 4);
  isTrue(textInput.completed);

  deepEqual(makeStats(textInput.steps), {
    time: 300,
    speed: 800,
    length: 4,
    errors: 0,
    accuracy: 1.0,
    histogram: new Histogram([
      { codePoint: B, hitCount: 1, missCount: 0, timeToType: 102 },
      { codePoint: C, hitCount: 1, missCount: 0, timeToType: 103 },
      { codePoint: D, hitCount: 1, missCount: 0, timeToType: 104 },
    ]),
  });
});

test("accumulate and delete garbage", () => {
  const textInput = new TextInput("abc", {
    stopOnError: false,
    forgiveErrors: false,
    spaceSkipsWords: true,
  });

  equal(showSteps(textInput), "");
  equal(showChars(textInput), "[a]|b|c");
  equal(textInput.length, 3);
  equal(textInput.pos, 0);
  isFalse(textInput.completed);

  equal(textInput.appendChar(100, X, 100), Feedback.Failed);
  equal(showSteps(textInput), "");
  equal(showChars(textInput), "*x|[a]|b|c");
  equal(textInput.length, 3);
  equal(textInput.pos, 0);
  isFalse(textInput.completed);

  equal(textInput.appendChar(200, A, 100), Feedback.Failed);
  equal(showSteps(textInput), "");
  equal(showChars(textInput), "*x|*a|[a]|b|c");
  equal(textInput.length, 3);
  equal(textInput.pos, 0);
  isFalse(textInput.completed);

  equal(textInput.clearChar(), Feedback.Succeeded);
  equal(showSteps(textInput), "");
  equal(showChars(textInput), "*x|[a]|b|c");
  equal(textInput.length, 3);
  equal(textInput.pos, 0);
  isFalse(textInput.completed);

  equal(textInput.clearChar(), Feedback.Succeeded);
  equal(showSteps(textInput), "");
  equal(showChars(textInput), "[a]|b|c");
  equal(textInput.length, 3);
  equal(textInput.pos, 0);
  isFalse(textInput.completed);

  equal(textInput.appendChar(500, A, 91), Feedback.Recovered);
  equal(showSteps(textInput), "!a,500,91");
  equal(showChars(textInput), "!a|[b]|c");
  equal(textInput.length, 3);
  equal(textInput.pos, 1);
  isFalse(textInput.completed);
});

test("limit garbage length", () => {
  const textInput = new TextInput("abc", {
    stopOnError: false,
    forgiveErrors: false,
    spaceSkipsWords: true,
  });

  for (let i = 1; i <= 100; i++) {
    equal(textInput.appendChar(i * 100, X, 100), Feedback.Failed);
  }

  equal(showSteps(textInput), "");
  equal(showChars(textInput), "*x|*x|*x|*x|*x|*x|*x|*x|*x|*x|[a]|b|c");
  equal(textInput.length, 3);
  equal(textInput.pos, 0);
  isFalse(textInput.completed);
});

test("handle backspace at the start of a word", () => {
  const textInput = new TextInput("abc", {
    stopOnError: false,
    forgiveErrors: false,
    spaceSkipsWords: true,
  });

  equal(textInput.appendChar(100, X, 100), Feedback.Failed);
  equal(showSteps(textInput), "");
  equal(showChars(textInput), "*x|[a]|b|c");
  equal(textInput.length, 3);
  equal(textInput.pos, 0);
  isFalse(textInput.completed);

  equal(textInput.clearChar(), Feedback.Succeeded);
  equal(showSteps(textInput), "");
  equal(showChars(textInput), "[a]|b|c");
  equal(textInput.length, 3);
  equal(textInput.pos, 0);
  isFalse(textInput.completed);

  equal(textInput.clearChar(), Feedback.Succeeded);
  equal(showSteps(textInput), "");
  equal(showChars(textInput), "[a]|b|c");
  equal(textInput.length, 3);
  equal(textInput.pos, 0);
  isFalse(textInput.completed);

  equal(textInput.appendChar(400, A, 101), Feedback.Recovered);
  equal(showSteps(textInput), "!a,400,101");
  equal(showChars(textInput), "!a|[b]|c");
  equal(textInput.length, 3);
  equal(textInput.pos, 1);
  isFalse(textInput.completed);
});

test("handle backspace in the middle of a word", () => {
  const textInput = new TextInput("abc", {
    stopOnError: false,
    forgiveErrors: false,
    spaceSkipsWords: true,
  });

  equal(textInput.appendChar(100, A, 101), Feedback.Succeeded);
  equal(showSteps(textInput), "a,100,101");
  equal(showChars(textInput), "a|[b]|c");
  equal(textInput.length, 3);
  equal(textInput.pos, 1);
  isFalse(textInput.completed);

  equal(textInput.appendChar(200, X, 100), Feedback.Failed);
  equal(showSteps(textInput), "a,100,101");
  equal(showChars(textInput), "a|*x|[b]|c");
  equal(textInput.length, 3);
  equal(textInput.pos, 1);
  isFalse(textInput.completed);

  equal(textInput.clearChar(), Feedback.Succeeded);
  equal(showSteps(textInput), "a,100,101");
  equal(showChars(textInput), "a|[b]|c");
  equal(textInput.length, 3);
  equal(textInput.pos, 1);
  isFalse(textInput.completed);

  equal(textInput.clearChar(), Feedback.Succeeded);
  equal(showSteps(textInput), "a,100,101");
  equal(showChars(textInput), "a|[b]|c");
  equal(textInput.length, 3);
  equal(textInput.pos, 1);
  isFalse(textInput.completed);

  equal(textInput.appendChar(500, B, 102), Feedback.Recovered);
  equal(showSteps(textInput), "a,100,101|!b,500,102");
  equal(showChars(textInput), "a|!b|[c]");
  equal(textInput.length, 3);
  equal(textInput.pos, 2);
  isFalse(textInput.completed);
});

test("forgive an inserted character", () => {
  const textInput = new TextInput("abc", {
    stopOnError: true,
    forgiveErrors: true,
    spaceSkipsWords: true,
  });

  equal(showSteps(textInput), "");
  equal(showChars(textInput), "[a]|b|c");
  equal(textInput.length, 3);
  equal(textInput.pos, 0);
  isFalse(textInput.completed);

  equal(textInput.appendChar(100, X, 100), Feedback.Failed);
  equal(showSteps(textInput), "");
  equal(showChars(textInput), "[a]|b|c");
  equal(textInput.length, 3);
  equal(textInput.pos, 0);
  isFalse(textInput.completed);

  equal(textInput.appendChar(200, A, 101), Feedback.Recovered);
  equal(showSteps(textInput), "!a,200,101");
  equal(showChars(textInput), "!a|[b]|c");
  equal(textInput.length, 3);
  equal(textInput.pos, 1);
  isFalse(textInput.completed);

  equal(textInput.appendChar(300, B, 102), Feedback.Succeeded);
  equal(showSteps(textInput), "!a,200,101|b,300,102");
  equal(showChars(textInput), "!a|b|[c]");
  equal(textInput.length, 3);
  equal(textInput.pos, 2);
  isFalse(textInput.completed);

  equal(textInput.appendChar(400, C, 103), Feedback.Succeeded);
  equal(showSteps(textInput), "!a,200,101|b,300,102|c,400,103");
  equal(showChars(textInput), "!a|b|c");
  equal(textInput.length, 3);
  equal(textInput.pos, 3);
  isTrue(textInput.completed);
});

test("forgive a skipped character", () => {
  const textInput = new TextInput("abcd", {
    stopOnError: true,
    forgiveErrors: true,
    spaceSkipsWords: true,
  });

  equal(textInput.appendChar(100, B, 101), Feedback.Failed);
  equal(showSteps(textInput), "");
  equal(showChars(textInput), "[a]|b|c|d");
  isFalse(textInput.completed);

  equal(textInput.appendChar(200, C, 102), Feedback.Failed);
  equal(showSteps(textInput), "");
  equal(showChars(textInput), "[a]|b|c|d");
  isFalse(textInput.completed);

  equal(textInput.appendChar(300, D, 103), Feedback.Recovered);
  equal(showSteps(textInput), "!a,100,0|b,100,101|c,200,102|d,300,103");
  equal(showChars(textInput), "!a|b|c|d");
  isTrue(textInput.completed);
});

test("forgive a replaced character", () => {
  const textInput = new TextInput("abcd", {
    stopOnError: true,
    forgiveErrors: true,
    spaceSkipsWords: true,
  });

  equal(textInput.appendChar(100, X, 101), Feedback.Failed);
  equal(showSteps(textInput), "");
  equal(showChars(textInput), "[a]|b|c|d");
  equal(textInput.length, 4);
  equal(textInput.pos, 0);
  isFalse(textInput.completed);

  equal(textInput.appendChar(200, B, 102), Feedback.Failed);
  equal(showSteps(textInput), "");
  equal(showChars(textInput), "[a]|b|c|d");
  equal(textInput.length, 4);
  equal(textInput.pos, 0);
  isFalse(textInput.completed);

  equal(textInput.appendChar(300, C, 103), Feedback.Failed);
  equal(showSteps(textInput), "");
  equal(showChars(textInput), "[a]|b|c|d");
  equal(textInput.length, 4);
  equal(textInput.pos, 0);
  isFalse(textInput.completed);

  equal(textInput.appendChar(400, D, 104), Feedback.Recovered);
  equal(showSteps(textInput), "!a,100,0|b,200,102|c,300,103|d,400,104");
  equal(showChars(textInput), "!a|b|c|d");
  equal(textInput.length, 4);
  equal(textInput.pos, 4);
  isTrue(textInput.completed);
});

test("ignore the whitespace key", () => {
  const textInput = new TextInput("abc", {
    stopOnError: true,
    forgiveErrors: true,
    spaceSkipsWords: false,
  });

  equal(textInput.appendChar(100, Space, 100), Feedback.Succeeded);
  equal(showSteps(textInput), "");
  equal(showChars(textInput), "[a]|b|c");
  equal(textInput.length, 3);
  equal(textInput.pos, 0);
  isFalse(textInput.completed);

  equal(textInput.appendChar(200, A, 101), Feedback.Succeeded);
  equal(showSteps(textInput), "a,200,101");
  equal(showChars(textInput), "a|[b]|c");
  equal(textInput.length, 3);
  equal(textInput.pos, 1);
  isFalse(textInput.completed);

  equal(textInput.appendChar(300, Space, 100), Feedback.Succeeded);
  equal(showSteps(textInput), "a,200,101");
  equal(showChars(textInput), "a|[b]|c");
  equal(textInput.length, 3);
  equal(textInput.pos, 1);
  isFalse(textInput.completed);

  equal(textInput.appendChar(400, B, 102), Feedback.Succeeded);
  equal(showSteps(textInput), "a,200,101|b,400,102");
  equal(showChars(textInput), "a|b|[c]");
  equal(textInput.length, 3);
  equal(textInput.pos, 2);
  isFalse(textInput.completed);
});

test("space in garbage", () => {
  const textInput = new TextInput("abc", {
    stopOnError: false,
    forgiveErrors: false,
    spaceSkipsWords: false,
  });

  equal(textInput.appendChar(100, X, 100), Feedback.Failed);
  equal(textInput.appendChar(200, Space, 100), Feedback.Failed);
  equal(showSteps(textInput), "");
  equal(showChars(textInput), "*x|* |[a]|b|c");
  equal(textInput.length, 3);
  equal(textInput.pos, 0);
  isFalse(textInput.completed);

  equal(textInput.clearChar(), Feedback.Succeeded);
  equal(showSteps(textInput), "");
  equal(showChars(textInput), "*x|[a]|b|c");
  equal(textInput.length, 3);
  equal(textInput.pos, 0);
  isFalse(textInput.completed);

  equal(textInput.clearChar(), Feedback.Succeeded);
  equal(showSteps(textInput), "");
  equal(showChars(textInput), "[a]|b|c");
  equal(textInput.length, 3);
  equal(textInput.pos, 0);
  isFalse(textInput.completed);

  equal(textInput.appendChar(500, A, 101), Feedback.Recovered);
  equal(showSteps(textInput), "!a,500,101");
  equal(showChars(textInput), "!a|[b]|c");
  equal(textInput.length, 3);
  equal(textInput.pos, 1);
  isFalse(textInput.completed);
});

test("space skips words at the beginning of a text, ignore space", () => {
  const textInput = new TextInput("abc", {
    stopOnError: true,
    forgiveErrors: true,
    spaceSkipsWords: true,
  });

  equal(textInput.appendChar(100, Space, 100), Feedback.Succeeded);
  equal(showSteps(textInput), "");
  equal(showChars(textInput), "[a]|b|c");
  isFalse(textInput.completed);
});

test("space skips words at the beginning of a word, ignore space", () => {
  const textInput = new TextInput("x abc", {
    stopOnError: true,
    forgiveErrors: true,
    spaceSkipsWords: true,
  });

  equal(textInput.appendChar(100, X, 101), Feedback.Succeeded);
  equal(textInput.appendChar(200, Space, 102), Feedback.Succeeded);
  equal(showSteps(textInput), "x,100,101| ,200,102");
  equal(showChars(textInput), "x| |[a]|b|c");
  isFalse(textInput.completed);

  equal(textInput.appendChar(300, Space, 103), Feedback.Succeeded);
  equal(showSteps(textInput), "x,100,101| ,200,102");
  equal(showChars(textInput), "x| |[a]|b|c");
  isFalse(textInput.completed);
});

test("space skips words at the beginning of a text, skip after error", () => {
  const textInput = new TextInput("abc", {
    stopOnError: true,
    forgiveErrors: true,
    spaceSkipsWords: true,
  });

  equal(textInput.appendChar(100, X, 101), Feedback.Failed);
  equal(textInput.appendChar(200, Space, 102), Feedback.Recovered);
  equal(showSteps(textInput), "!a,200,0|!b,200,0|!c,200,0");
  equal(showChars(textInput), "!a|!b|!c");
  isTrue(textInput.completed);
});

test("space skips words at the beginning of a word, skip after error", () => {
  const textInput = new TextInput("x abc", {
    stopOnError: true,
    forgiveErrors: true,
    spaceSkipsWords: true,
  });

  equal(textInput.appendChar(100, X, 101), Feedback.Succeeded);
  equal(textInput.appendChar(200, Space, 102), Feedback.Succeeded);
  equal(showSteps(textInput), "x,100,101| ,200,102");
  equal(showChars(textInput), "x| |[a]|b|c");
  isFalse(textInput.completed);

  equal(textInput.appendChar(300, X, 103), Feedback.Failed);
  equal(textInput.appendChar(400, Space, 104), Feedback.Recovered);
  equal(showSteps(textInput), "x,100,101| ,200,102|!a,400,0|!b,400,0|!c,400,0");
  equal(showChars(textInput), "x| |!a|!b|!c");
  isTrue(textInput.completed);
});

test("space skips words in the middle of a word, skip word", () => {
  const textInput = new TextInput("x abc", {
    stopOnError: true,
    forgiveErrors: true,
    spaceSkipsWords: true,
  });

  equal(textInput.appendChar(100, X, 101), Feedback.Succeeded);
  equal(textInput.appendChar(200, Space, 102), Feedback.Succeeded);
  equal(textInput.appendChar(300, A, 103), Feedback.Succeeded);
  equal(showSteps(textInput), "x,100,101| ,200,102|a,300,103");
  equal(showChars(textInput), "x| |a|[b]|c");
  isFalse(textInput.completed);

  equal(textInput.appendChar(400, Space, 104), Feedback.Recovered);
  equal(
    showSteps(textInput),
    "x,100,101| ,200,102|a,300,103|!b,400,0|!c,400,0",
  );
  equal(showChars(textInput), "x| |a|!b|!c");
  isTrue(textInput.completed);
});

test("space skips words at the beginning of a text, remove garbage", () => {
  const textInput = new TextInput("abc", {
    stopOnError: false,
    forgiveErrors: true,
    spaceSkipsWords: true,
  });

  equal(textInput.appendChar(100, X, 101), Feedback.Failed);
  equal(showSteps(textInput), "");
  equal(showChars(textInput), "*x|[a]|b|c");
  equal(textInput.appendChar(200, Space, 102), Feedback.Recovered);
  equal(showSteps(textInput), "!a,200,0|!b,200,0|!c,200,0");
  equal(showChars(textInput), "!a|!b|!c");
  isTrue(textInput.completed);
});

test("space skips words in the middle of a word, remove garbage", () => {
  const textInput = new TextInput("x abc", {
    stopOnError: false,
    forgiveErrors: true,
    spaceSkipsWords: true,
  });

  equal(textInput.appendChar(100, X, 101), Feedback.Succeeded);
  equal(textInput.appendChar(200, Space, 102), Feedback.Succeeded);
  equal(textInput.appendChar(300, A, 103), Feedback.Succeeded);
  equal(textInput.appendChar(300, X, 104), Feedback.Failed);
  equal(showSteps(textInput), "x,100,101| ,200,102|a,300,103");
  equal(showChars(textInput), "x| |a|*x|[b]|c");
  isFalse(textInput.completed);

  equal(textInput.appendChar(400, Space, 105), Feedback.Recovered);
  equal(
    showSteps(textInput),
    "x,100,101| ,200,102|a,300,103|!b,400,0|!c,400,0",
  );
  equal(showChars(textInput), "x| |a|!b|!c");
  isTrue(textInput.completed);
});

test("normalize characters", () => {
  const check = (text: string, input: string) => {
    const textInput = new TextInput(text, {
      stopOnError: true,
      forgiveErrors: false,
      spaceSkipsWords: false,
    });
    equal(textInput.text, text);
    let timeStamp = 0;
    for (const codePoint of toCodePoints(input)) {
      equal(
        textInput.appendChar((timeStamp += 100), codePoint, 100),
        Feedback.Succeeded,
      );
    }
  };

  check(`‘’`, `''`);
  check(`‘’`, `‘’`);
  check(`“”`, `""`);
  check(`“”`, `“”`);
  check(`«»`, `""`);
  check(`«»`, `«»`);
  check(`¿?¡!`, `??!!`);
  check(`¿?¡!`, `¿?¡!`);
});

test("whitespace", () => {
  const textInput = new TextInput("a  ", {
    stopOnError: true,
    forgiveErrors: false,
    spaceSkipsWords: false,
  });

  equal(textInput.appendChar(100, A, 100), Feedback.Succeeded);
  equal(textInput.appendChar(200, Space, 100), Feedback.Succeeded);
  equal(textInput.appendChar(300, Space, 100), Feedback.Succeeded);
  equal(textInput.length, 3);
  equal(textInput.pos, 3);
  isTrue(textInput.completed);
});

test("emoji", () => {
  const textInput = new TextInput("🍬🍭", {
    stopOnError: true,
    forgiveErrors: true,
    spaceSkipsWords: true,
  });

  equal(showSteps(textInput), "");
  equal(showChars(textInput), "[🍬]|🍭");
  equal(textInput.length, 2);
  equal(textInput.pos, 0);
  isFalse(textInput.completed);

  equal(textInput.appendChar(100, 0x1f36c, 101), Feedback.Succeeded);
  equal(showSteps(textInput), "🍬,100,101");
  equal(showChars(textInput), "🍬|[🍭]");
  equal(textInput.length, 2);
  equal(textInput.pos, 1);
  isFalse(textInput.completed);

  equal(textInput.appendChar(200, 0x1f36d, 102), Feedback.Succeeded);
  equal(showSteps(textInput), "🍬,100,101|🍭,200,102");
  equal(showChars(textInput), "🍬|🍭");
  equal(textInput.length, 2);
  equal(textInput.pos, 2);
  isTrue(textInput.completed);
});

function showSteps({ steps }: TextInput) {
  return steps
    .map(({ codePoint, timeStamp, timeToType, typo }) => {
      let s = String.fromCodePoint(codePoint);
      s = `${s},${timeStamp},${timeToType}`;
      if (typo) {
        s = `!${s}`;
      }
      return s;
    })
    .join("|");
}

function showChars({ chars }: TextInput) {
  return chars
    .map(({ codePoint, attrs }) => {
      let s = String.fromCodePoint(codePoint);
      if (attrs & Attr.Miss) {
        s = `!${s}`;
      }
      if (attrs & Attr.Garbage) {
        s = `*${s}`;
      }
      if (attrs & Attr.Cursor) {
        s = `[${s}]`;
      }
      return s;
    })
    .join("|");
}
