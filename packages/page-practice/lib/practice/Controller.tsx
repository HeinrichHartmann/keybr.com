import { filterText, type KeyId, useKeyboard } from "@keybr/keyboard";
import { BooksLesson, practiceMatching } from "@keybr/lesson";
import { type Result, useRecentPractice } from "@keybr/result";
import { useSettings } from "@keybr/settings";
import {
  hardModeProp,
  type LineList,
  toTextDisplaySettings,
} from "@keybr/textinput";
import { addKey, deleteKey, emulateLayout } from "@keybr/textinput-events";
import { useSoundPlayer } from "@keybr/textinput-sounds";
import { useDocumentEvent, useHotkeys, useWindowEvent } from "@keybr/widget";
import {
  memo,
  type ReactNode,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { LessonSkippedContext } from "./completed.ts";
import { PracticeFrameContext } from "./frame.ts";
import { Presenter } from "./Presenter.tsx";
import {
  type LastLesson,
  LessonState,
  makeLastLesson,
  type Progress,
} from "./state/index.ts";

export const Controller = memo(function Controller({
  progress,
  onResult,
}: {
  readonly progress: Progress;
  readonly onResult: (result: Result) => void;
}): ReactNode {
  const { settings } = useSettings();
  const display = useMemo(() => toTextDisplaySettings(settings), [settings]);
  const {
    state,
    handleResetLesson,
    handleSkipLesson,
    handlePreviousLesson,
    handleLeaveInput,
    handleKeyDown,
    handleKeyUp,
    handleInput,
  } = useLessonState(progress, onResult);
  const onSkipped = useContext(LessonSkippedContext);
  const { previousPassage } = useContext(PracticeFrameContext);
  const skipLesson = () => {
    handleSkipLesson();
    onSkipped?.();
  };
  useHotkeys({
    ["Ctrl+ArrowLeft"]: handleResetLesson,
    ["Ctrl+ArrowRight"]: skipLesson,
    ["Escape"]: handleResetLesson,
  });
  useWindowEvent("focus", handleResetLesson);
  useWindowEvent("blur", handleResetLesson);
  useDocumentEvent("visibilitychange", handleResetLesson);
  return (
    <Presenter
      display={display}
      state={state}
      lines={state.lines}
      depressedKeys={state.depressedKeys}
      onResetLesson={handleResetLesson}
      onPreviousLesson={
        previousPassage === undefined
          ? progress.hasPrevious
            ? handlePreviousLesson
            : null
          : previousPassage
      }
      onSkipLesson={skipLesson}
      onLeaveInput={handleLeaveInput}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      onInput={handleInput}
    />
  );
});

function useLessonState(
  progress: Progress,
  onResult: (result: Result) => void,
) {
  const keyboard = useKeyboard();
  const { readingParagraph } = useContext(PracticeFrameContext);
  const { settings } = useSettings();
  const { skipPunctuation, acceptLowercase } = practiceMatching(settings);
  const hardMode = settings.get(hardModeProp);
  const recent = useRecentPractice();
  const recentRef = useRef(recent);
  recentRef.current = recent;
  const trailing = useRef<readonly number[]>([]);
  const playSounds = useSoundPlayer();
  const player = useRef(playSounds);
  player.current = playSounds;
  const [key, setKey] = useState(0); // Creates new LessonState instances.
  const [, setLines] = useState<LineList>({ text: "", lines: [] }); // Forces UI update.
  const [, setDepressedKeys] = useState<readonly KeyId[]>([]); // Forces UI update.
  const lastLessonRef = useRef<LastLesson | null>(null);

  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;

  const handlers = useMemo(() => {
    // New lesson.
    let poemFinished = false;
    const state = new LessonState(
      progress,
      (result, textInput) => {
        const { lesson } = progress;
        trailing.current = textInput.pendingPunctuation;
        poemFinished =
          lesson instanceof BooksLesson &&
          lesson.currentPassage?.isLast === true;
        if (!poemFinished && readingParagraph == null) setKey(key + 1);
        lastLessonRef.current = makeLastLesson(result, textInput.steps);
        const sample = state.review(result);
        if (sample) recentRef.current?.record(sample);
        onResultRef.current(result);
      },
      readingParagraph,
    );
    state.lastLesson = lastLessonRef.current;
    setLines(state.lines);
    setDepressedKeys(state.depressedKeys);
    const handleLeaveInput = () => {
      setDepressedKeys((state.depressedKeys = []));
    };
    const handleResetLesson = () => {
      trailing.current = [];
      if (poemFinished) return;
      state.resetLesson();
      setLines(state.lines);
      handleLeaveInput();
    };
    const handlePreviousLesson = () => {
      poemFinished = false;
      trailing.current = [];
      state.previousLesson();
      state.lastLesson = null;
      if (recentRef.current?.showLast) recentRef.current.dismiss();
      setLines(state.lines);
      handleLeaveInput();
    };
    const handleSkipLesson = () => {
      recentRef.current?.dismiss();
      trailing.current = [];
      if (poemFinished) return;
      state.skipLesson();
      setLines(state.lines);
      handleLeaveInput();
    };
    const { onKeyDown, onKeyUp, onInput } = emulateLayout(
      state.settings,
      keyboard,
      {
        onKeyDown: (event) => {
          setDepressedKeys(
            (state.depressedKeys = addKey(state.depressedKeys, event.code)),
          );
        },
        onKeyUp: (event) => {
          setDepressedKeys(
            (state.depressedKeys = deleteKey(state.depressedKeys, event.code)),
          );
        },
        onInput: (event) => {
          if (poemFinished) return;
          if (trailing.current.length) {
            const index =
              event.inputType === "appendChar"
                ? trailing.current.findIndex(
                    (cp) =>
                      cp === event.codePoint ||
                      filterText.normalize(cp) === event.codePoint,
                  )
                : -1;
            trailing.current =
              index < 0 ? [] : trailing.current.slice(index + 1);
            if (index >= 0) return;
          }
          state.lastLesson = null;
          if (recentRef.current?.showLast) recentRef.current.dismiss();
          const feedback = state.onInput(event);
          setLines(state.lines);
          player.current(feedback, event.codePoint);
        },
      },
    );
    return {
      state,
      handleResetLesson,
      handleSkipLesson,
      handlePreviousLesson,
      handleLeaveInput,
      handleKeyDown: onKeyDown,
      handleKeyUp: onKeyUp,
      handleInput: onInput,
    };
  }, [progress, keyboard, key, readingParagraph]);
  useLayoutEffect(() => {
    if (!skipPunctuation) trailing.current = [];
    handlers.state.setMatching({
      hardMode,
      skipPunctuation,
      lowerCase: acceptLowercase
        ? progress.lesson.model.language.lowerCase
        : undefined,
    });
    setLines(handlers.state.lines);
  }, [handlers, skipPunctuation, acceptLowercase, hardMode, progress]);
  return handlers;
}
