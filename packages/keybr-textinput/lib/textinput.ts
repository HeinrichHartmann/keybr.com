import { filterText } from "@keybr/keyboard";
import { type CodePoint } from "@keybr/unicode";
import {
  Attr,
  type Char,
  flattenStyledText,
  type LineList,
  splitStyledText,
  type StyledText,
} from "./chars.ts";
import { HardMode, type TextInputSettings } from "./settings.ts";

export enum Feedback {
  Succeeded,
  Recovered,
  Failed,
  Retry,
}

export type Step = {
  readonly timeStamp: number;
  readonly codePoint: CodePoint;
  readonly timeToType: number;
  readonly typo: boolean;
};

export type StepListener = (step: Step) => void;

export type InputMatching = {
  readonly hardMode?: HardMode;
  readonly skipPunctuation: boolean;
  readonly lowerCase?: (text: string) => string;
};

const recoverBufferLength = 3;
const garbageBufferLength = 10;

const enum MatchKind {
  Required,
  Punctuation,
  Aside,
}

function classifyPassage(chars: readonly Char[]): MatchKind[] {
  const kinds = chars.map<MatchKind>(({ codePoint }) =>
    /\p{P}/u.test(String.fromCodePoint(codePoint))
      ? MatchKind.Punctuation
      : MatchKind.Required,
  );
  const opens: number[] = [];
  const ends = new Map<number, number>();
  for (const [i, { codePoint }] of chars.entries()) {
    if (codePoint === 40) opens.push(i);
    if (codePoint === 41 && opens.length) ends.set(opens.pop()!, i + 1);
  }
  if (!ends.size) return kinds;
  for (let i = 0; i < chars.length; i++) {
    const end = ends.get(i);
    if (end != null) {
      kinds.fill(MatchKind.Aside, i, end);
      i = end - 1;
    }
  }
  // Where an aside disappears, keep just one word boundary, not a double
  // space (or a leading/trailing space when the aside starts/ends a passage).
  let start = 0;
  for (let i = 0; i <= chars.length; i++) {
    if (
      i < chars.length &&
      (kinds[i] !== MatchKind.Required || chars[i].codePoint === 32)
    )
      continue;
    if (kinds.slice(start, i).includes(MatchKind.Aside)) {
      let keepSpace = start > 0 && i < chars.length;
      for (let j = i - 1; j >= start; j--) {
        if (kinds[j] === MatchKind.Required) {
          if (!keepSpace) kinds[j] = MatchKind.Aside;
          keepSpace = false;
        }
      }
    }
    start = i + 1;
  }
  return kinds;
}

export class TextInput {
  readonly text: StyledText;
  readonly stopOnError: boolean;
  readonly forgiveErrors: boolean;
  readonly spaceSkipsWords: boolean;
  readonly onStep: StepListener;
  readonly #text: string;
  readonly #chars: readonly Char[];
  #matching: InputMatching = { skipPunctuation: false };
  readonly #kinds: readonly MatchKind[];
  readonly #asideOnly: boolean;
  #filteredPrompt?: { text: string; offsets: number[] };
  #dismissed = false;
  // After a rewind, scoring follows typed attempts rather than the caret.
  #attempts?: Step[];
  #retryMark?: {
    readonly start: number;
    readonly end: number;
    readonly mode: HardMode;
  };
  get retry() {
    return this.#retryMark;
  }
  #steps: (Step & { readonly char: Char; readonly index: number })[] = [];
  #garbage: (Step & { readonly char: Char })[] = [];
  #typo!: boolean;
  #output!: { chars: Char[]; lines: LineList; remaining: Char[] };

  constructor(
    text: StyledText,
    { stopOnError, forgiveErrors, spaceSkipsWords }: TextInputSettings,
    onStep: StepListener = () => {},
  ) {
    this.text = text;
    this.stopOnError = stopOnError;
    this.forgiveErrors = forgiveErrors;
    this.spaceSkipsWords = spaceSkipsWords;
    this.onStep = onStep;
    this.#text = flattenStyledText(text);
    this.#chars = splitStyledText(text);
    this.#kinds = classifyPassage(this.#chars);
    this.#asideOnly =
      !this.#kinds.includes(MatchKind.Required) &&
      this.#kinds.includes(MatchKind.Aside);
    this.reset();
  }

  reset(): void {
    this.#attempts = undefined;
    this.#retryMark = undefined;
    this.#dismissed = false;
    this.#steps = [];
    this.#garbage = [];
    this.#typo = false;
    this.#update();
  }

  get length(): number {
    return this.#chars.length;
  }

  at(index: number): Char {
    return this.#chars.at(index)!;
  }

  get pos(): number {
    return this.#dismissed ? this.length : this.#nextRequired(this.#typedEnd);
  }

  get focusPrompt(): { text: string; position: number } {
    if (!this.#matching.skipPunctuation) {
      return { text: this.#text, position: this.pos };
    }
    if (!this.#filteredPrompt) {
      const letters: string[] = [];
      const offsets = [0];
      for (const [i, char] of this.#chars.entries()) {
        if (this.#kinds[i] === MatchKind.Required)
          letters.push(String.fromCodePoint(char.codePoint));
        offsets.push(letters.length);
      }
      // An all-aside passage advances with Space. A punctuation-only passage
      // still requires its first character.
      if (!letters.length && this.length) {
        letters.push(
          this.#asideOnly ? "␣" : String.fromCodePoint(this.at(0).codePoint),
        );
        offsets[this.length] = 1;
      }
      const text = letters.join("");
      this.#filteredPrompt = { text, offsets };
    }
    const { text, offsets } = this.#filteredPrompt;
    return { text, position: offsets[this.pos] };
  }

  get #typedEnd() {
    return (this.#steps.at(-1)?.index ?? -1) + 1;
  }

  #nextRequired(index: number) {
    if (this.#matching.skipPunctuation) {
      const start = index;
      while (index < this.length && this.#kinds[index] !== MatchKind.Required)
        index++;
      // Even a punctuation-only passage needs a keystroke to finish.
      if (start === 0 && index === this.length) return 0;
    }
    return index;
  }

  setMatching(matching: InputMatching) {
    if (matching.hardMode !== this.#matching.hardMode) {
      this.#garbage = [];
      this.#typo = false;
      this.#retryMark = undefined;
    }
    this.#matching = matching;
    this.#update();
  }

  get pendingPunctuation(): readonly CodePoint[] {
    return this.#chars
      .slice(this.#typedEnd, this.pos)
      .flatMap(({ codePoint }, i) =>
        this.#kinds[this.#typedEnd + i] === MatchKind.Punctuation
          ? [codePoint]
          : [],
      );
  }

  #matches(expected: number, actual: number) {
    return (
      expected === actual ||
      filterText.normalize(expected) === actual ||
      this.#matching.lowerCase?.(String.fromCodePoint(expected)) ===
        String.fromCodePoint(actual)
    );
  }

  get completed(): boolean {
    return this.pos === this.length;
  }

  get steps(): readonly Step[] {
    return this.#attempts ?? this.#steps;
  }

  get chars(): readonly Char[] {
    return this.#output.chars;
  }

  get lines(): LineList {
    return this.#output.lines;
  }

  get remaining(): readonly Char[] {
    return this.#output.remaining;
  }

  onInput({
    timeStamp,
    inputType,
    codePoint,
    timeToType,
  }: {
    readonly timeStamp: number;
    readonly inputType:
      "appendChar" | "appendLineBreak" | "clearChar" | "clearWord";
    readonly codePoint: CodePoint;
    readonly timeToType: number;
  }): Feedback {
    switch (inputType) {
      case "appendChar":
        return this.appendChar(timeStamp, codePoint, timeToType);
      case "appendLineBreak":
        return this.appendChar(timeStamp, 0x0020, timeToType);
      case "clearChar":
        return this.clearChar();
      case "clearWord":
        return this.clearWord();
    }
  }

  clearChar(): Feedback {
    this.#garbage.pop();
    this.#typo = true;
    return this.#return(Feedback.Succeeded);
  }

  clearWord(): Feedback {
    this.#garbage = [];
    while (
      this.#typedEnd > 0 &&
      this.at(this.#typedEnd - 1).codePoint !== 0x0020
    ) {
      this.#steps.pop();
    }
    this.#typo = true;
    return this.#return(Feedback.Succeeded);
  }

  appendChar(
    timeStamp: number,
    codePoint: CodePoint,
    timeToType: number,
  ): Feedback {
    this.#retryMark = undefined;
    if (
      this.#matching.skipPunctuation &&
      this.#asideOnly &&
      codePoint === 32 &&
      !this.completed
    ) {
      this.#dismissed = true;
      return this.#return(Feedback.Succeeded);
    }
    let index = this.pos;
    for (let i = this.#typedEnd; i < index; i++) {
      if (
        this.#kinds[i] === MatchKind.Punctuation &&
        this.#matches(this.at(i).codePoint, codePoint)
      ) {
        index = i;
        break;
      }
    }
    if (index === this.length) {
      throw new Error();
    }

    const { codePoint: expected } = this.at(index);
    const hardMode = this.#matching.hardMode ?? HardMode.Off;
    if (hardMode !== HardMode.Off && !this.#matches(expected, codePoint)) {
      const miss = { timeStamp, codePoint: expected, timeToType, typo: true };
      (this.#attempts ??= [...this.#steps]).push(miss);
      this.onStep(miss);
      if (hardMode === HardMode.Word) {
        // A word is committed only after its required separator was typed.
        while (this.#steps.length) {
          const last = this.#steps.at(-1)!;
          if (this.at(last.index).codePoint === 32) break;
          this.#steps.pop();
        }
        const start = this.pos;
        let end = start;
        while (end < this.length && this.at(end).codePoint !== 32) end++;
        this.#retryMark = {
          start,
          end: Math.max(start + 1, end),
          mode: hardMode,
        };
      } else {
        this.#steps = [];
        this.#retryMark = { start: 0, end: this.length, mode: hardMode };
      }
      this.#typo = false;
      return this.#return(Feedback.Retry);
    }

    if (expected !== 0x0020 && codePoint === 0x0020) {
      if (
        this.spaceSkipsWords &&
        ((this.pos > 0 && this.at(this.pos - 1).codePoint !== 0x0020) ||
          this.#typo)
      ) {
        this.#skipWord(timeStamp);
        return this.#return(Feedback.Recovered);
      }
      if (this.#garbage.length === 0 && !this.#typo) {
        return this.#return(Feedback.Succeeded);
      }
    }

    if (
      this.#matches(expected, codePoint) &&
      (this.forgiveErrors || this.#garbage.length === 0)
    ) {
      const typo = this.#typo;
      this.#addStep(
        {
          timeStamp,
          codePoint,
          timeToType,
          typo,
        },
        index,
      );
      this.#garbage = [];
      this.#typo = false;
      if (typo) {
        return this.#return(Feedback.Recovered);
      } else {
        return this.#return(Feedback.Succeeded);
      }
    }

    this.#typo = true;
    if (!this.stopOnError || this.forgiveErrors) {
      if (this.#garbage.length < garbageBufferLength) {
        this.#garbage.push({
          char: {
            codePoint,
            attrs: Attr.Garbage,
            cls: null,
          },
          timeStamp,
          codePoint,
          timeToType,
          typo: false,
        });
      }
    }
    if (
      this.forgiveErrors &&
      (this.#handleReplacedCharacter() || this.#handleSkippedCharacter())
    ) {
      return this.#return(Feedback.Recovered);
    } else {
      return this.#return(Feedback.Failed);
    }
  }

  #return(feedback: Feedback): Feedback {
    this.#update();
    return feedback;
  }

  #update(): void {
    const text = this.#text;
    const remaining = this.#chars.slice(this.pos);
    const chars = this.#chars.slice(0, this.pos);
    for (const { index, char } of this.#steps) chars[index] = char;
    for (let i = 0; i < chars.length; i++) {
      if (chars[i].attrs === Attr.Normal)
        chars[i] = { ...chars[i], attrs: Attr.Revealed };
    }
    if (!this.stopOnError) {
      chars.push(...this.#garbage.map(({ char }) => char));
    }
    if (remaining.length > 0) {
      const [head, ...tail] = remaining;
      chars.push({ ...head, attrs: Attr.Cursor }, ...tail);
    }
    if (this.#retryMark) {
      const { start, end } = this.#retryMark;
      for (let i = start; i < end; i++) {
        chars[i] = { ...chars[i], attrs: chars[i].attrs | Attr.Retry };
      }
    }
    const lines = { text, lines: [{ text, chars }] };
    this.#output = { chars, lines, remaining };
  }

  #addStep(step: Step, index = this.pos): void {
    const attrs = step.typo ? Attr.Miss : Attr.Hit;
    this.#steps.push({ ...step, index, char: { ...this.at(index), attrs } });
    this.#attempts?.push(step);
    this.onStep(step);
  }

  #skipWord(timeStamp: number): void {
    // Skip the remaining non-space characters inside the word.
    while (this.pos < this.length && this.at(this.pos).codePoint !== 0x0020) {
      this.#addStep({
        timeStamp,
        codePoint: this.at(this.pos).codePoint,
        timeToType: 0,
        typo: true,
      });
    }
    // Skip the space character to position at the beginning of the next word.
    if (this.pos < this.length && this.at(this.pos).codePoint === 0x0020) {
      this.#addStep({
        timeStamp,
        codePoint: this.at(this.pos).codePoint,
        timeToType: 0,
        typo: false,
      });
    }
    this.#garbage = [];
    this.#typo = false;
  }

  #handleReplacedCharacter(): boolean {
    // text:    abcd
    // garbage: xbcd
    // offset:  0

    // Check if the buffer size is right.
    if (
      this.pos + recoverBufferLength + 1 > this.length ||
      this.#garbage.length < recoverBufferLength + 1
    ) {
      return false;
    }

    // Check whether we can recover.
    if (!this.#canRecover(1)) return false;

    // Append a step with an error.
    this.#addStep({
      timeStamp: this.#garbage[0].timeStamp,
      codePoint: this.at(this.pos).codePoint,
      timeToType: 0,
      typo: true,
    });

    // Append successful steps.
    for (let i = 1; i < this.#garbage.length; i++) {
      this.#addStep(this.#garbage[i]);
    }

    this.#garbage = [];
    this.#typo = false;
    return true;
  }

  #handleSkippedCharacter(): boolean {
    // text:    abcd
    // garbage: bcd
    // offset:  0

    // Check if the buffer size is right.
    if (
      this.pos + recoverBufferLength + 1 > this.length ||
      this.#garbage.length < recoverBufferLength
    ) {
      return false;
    }

    // Check whether we can recover.
    if (!this.#canRecover(0)) return false;

    // Append a step with an error.
    this.#addStep({
      timeStamp: this.#garbage[0].timeStamp,
      codePoint: this.at(this.pos).codePoint,
      timeToType: 0,
      typo: true,
    });

    // Append successful steps.
    for (let i = 0; i < this.#garbage.length; i++) {
      this.#addStep(this.#garbage[i]);
    }

    this.#garbage = [];
    this.#typo = false;
    return true;
  }

  #canRecover(start: number) {
    let pos = this.pos;
    for (const key of this.#garbage.slice(start)) {
      pos = this.#nextRequired(pos + 1);
      if (
        pos >= this.length ||
        !this.#matches(this.at(pos).codePoint, key.codePoint)
      )
        return false;
    }
    return true;
  }
}
