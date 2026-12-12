import { keyboardProps, type KeyId } from "@keybr/keyboard";
import {
  type DailyGoal,
  type Lesson,
  type LessonKeys,
  lessonProps,
} from "@keybr/lesson";
import {
  type KeyStatsMap,
  type PracticeSample,
  Result,
  type StreakList,
  type SummaryStats,
} from "@keybr/result";
import { type Settings } from "@keybr/settings";
import {
  countErrors,
  Feedback,
  HardMode,
  type InputMatching,
  type LineList,
  makeStats,
  passageText,
  type StyledText,
  TextInput,
  type TextInputSettings,
  toTextInputSettings,
} from "@keybr/textinput";
import { type IInputEvent } from "@keybr/textinput-events";
import { type CodePoint } from "@keybr/unicode";
import { type LastLesson } from "./last-lesson.ts";
import { type Progress } from "./progress.ts";

export class LessonState {
  readonly #onResult: (result: Result, textInput: TextInput) => void;
  readonly settings: Settings;
  readonly lesson: Lesson;
  readonly textInputSettings: TextInputSettings;
  readonly keyStatsMap: KeyStatsMap;
  readonly summaryStats: SummaryStats;
  readonly streakList: StreakList;
  readonly dailyGoal: DailyGoal;
  readonly lessonKeys: LessonKeys;

  lastLesson: LastLesson | null = null;

  textInput!: TextInput; // Mutable.
  lines!: LineList; // Mutable.
  suffix!: readonly CodePoint[]; // Mutable.
  depressedKeys: readonly KeyId[] = []; // Mutable.
  #matching?: InputMatching;
  #wordRetries = 0;
  #lessonRetries = 0;
  #started = false;
  #mixedRules = false;
  readonly #progress: Progress;

  constructor(
    progress: Progress,
    onResult: (result: Result, textInput: TextInput) => void,
    readonly readingParagraph?: string,
  ) {
    this.#onResult = onResult;
    this.#progress = progress;
    this.settings = progress.settings;
    this.lesson = progress.lesson;
    this.textInputSettings = toTextInputSettings(this.settings);
    this.keyStatsMap = progress.keyStatsMap.copy();
    this.summaryStats = progress.summaryStats.copy();
    this.streakList = progress.streakList.copy();
    this.dailyGoal = progress.dailyGoal.copy();
    this.lessonKeys = this.lesson.update(this.keyStatsMap);
    this.skipLesson();
  }

  resetLesson() {
    this.#reset(this.textInput.text);
  }

  skipLesson() {
    this.#reset(
      this.readingParagraph != null
        ? passageText(this.readingParagraph)
        : this.#progress.nextText(this.lessonKeys),
    );
  }

  previousLesson() {
    this.#reset(this.#progress.previousText());
  }

  onInput(event: IInputEvent): Feedback {
    this.#started = true;
    const feedback = this.textInput.onInput(event);
    if (feedback === Feedback.Retry) {
      if (this.#matching?.hardMode === HardMode.Word) this.#wordRetries++;
      else this.#lessonRetries++;
    }
    this.#afterInput();
    return feedback;
  }

  setMatching(matching: InputMatching) {
    if (
      this.#started &&
      this.#matching &&
      (matching.hardMode !== this.#matching.hardMode ||
        matching.lowerCase !== this.#matching.lowerCase ||
        matching.skipPunctuation !== this.#matching.skipPunctuation)
    )
      this.#mixedRules = true;
    this.#matching = matching;
    if (this.textInput.completed) return;
    this.textInput.setMatching(matching);
    this.#afterInput();
  }

  #afterInput() {
    this.lines = this.textInput.lines;
    this.suffix = this.textInput.remaining.map(({ codePoint }) => codePoint);
    if (this.textInput.completed) {
      this.#onResult(this.#makeResult(), this.textInput);
    }
  }

  #reset(fragment: StyledText) {
    this.#wordRetries = this.#lessonRetries = 0;
    this.#started = this.#mixedRules = false;
    this.textInput = new TextInput(fragment, this.textInputSettings);
    if (this.#matching) this.textInput.setMatching(this.#matching);
    this.lines = this.textInput.lines;
    this.suffix = this.textInput.remaining.map(({ codePoint }) => codePoint);
  }

  #makeResult(timeStamp = Date.now()) {
    return Result.fromStats(
      this.settings.get(keyboardProps.layout),
      this.settings.get(lessonProps.type).textType,
      timeStamp,
      makeStats(this.textInput.steps),
    );
  }

  review(result: Result): PracticeSample | null {
    const { steps } = this.textInput;
    if (!steps.length) return null;
    const matching = this.#matching;
    return {
      timeStamp: result.timeStamp,
      layout: result.layout.id,
      mode: this.settings.get(lessonProps.type).id,
      rules: this.#mixedRules
        ? null
        : JSON.stringify([
            this.lesson.model.language.id,
            matching?.hardMode ?? HardMode.Off,
            Boolean(matching?.skipPunctuation),
            Boolean(matching?.lowerCase),
            this.textInputSettings,
          ]),
      accuracy: 1 - countErrors(steps) / steps.length,
      speed: result.time > 0 ? (steps.length * 60000) / result.time : null,
      wordRetries: this.#wordRetries,
      lessonRetries: this.#lessonRetries,
    };
  }
}
