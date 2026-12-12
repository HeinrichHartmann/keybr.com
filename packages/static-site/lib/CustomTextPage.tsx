import { KeyboardProvider, useKeyboard } from "@keybr/keyboard";
import { lessonProps, LessonType } from "@keybr/lesson";
import { LessonReview } from "@keybr/lesson-ui";
import { ScreenFrame } from "@keybr/pages-shared";
import { SettingsContext, useSettings } from "@keybr/settings";
import {
  type ClipboardEvent,
  type ComponentType,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useIntl } from "react-intl";
import { useNavigate } from "react-router";
import { ChapterJump } from "./ChapterJump.tsx";
import { buildPassages, cleanText, titleOf } from "./custom-text.ts";
import {
  addToHistory,
  readHistory,
  removeFromHistory,
} from "./custom-text-history.ts";
import * as styles from "./CustomTextPage.module.less";
import { type CustomPracticeProps } from "./pages/custom-text.tsx";
import { getShellStrings } from "./strings.ts";

function safeLocalStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function CustomTextPage({
  practice,
}: {
  readonly practice: ComponentType<CustomPracticeProps>;
}) {
  return (
    <KeyboardProvider>
      <Content practice={practice} />
    </KeyboardProvider>
  );
}

function Content({
  practice: Practice,
}: {
  readonly practice: ComponentType<CustomPracticeProps>;
}) {
  const strings = getShellStrings(useIntl().locale);
  const navigate = useNavigate();
  const { settings, updateSettings } = useSettings();
  const keyboard = useKeyboard();
  const [source, setSource] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [index, setIndex] = useState(0);
  const [restart, setRestart] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [history, setHistory] = useState(() => readHistory(safeLocalStorage()));
  const input = useRef<HTMLTextAreaElement>(null);
  const trainer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    input.current?.focus();
  }, [source]);
  // Focus the asynchronously loaded passage once, not while a toolbar is open.
  useEffect(() => {
    if (source == null) {
      return;
    }
    let attempts = 0;
    const timer = setInterval(() => {
      const target = trainer.current?.querySelector("textarea");
      if (target != null) {
        if (document.activeElement !== target) target.focus();
        clearInterval(timer);
      }
      if (++attempts >= 30) {
        clearInterval(timer);
      }
    }, 100);
    return () => {
      clearInterval(timer);
    };
  }, [source, index, restart]);

  const options = useMemo(
    () => ({
      codePoints: keyboard.getCodePoints(),
    }),
    [keyboard],
  );
  const passages = useMemo(
    () => (source != null ? buildPassages(source, options) : []),
    [source, options],
  );
  const chapters = useMemo(
    () =>
      passages.flatMap(({ chapter, text }, paragraphIndex) =>
        passages[paragraphIndex - 1]?.chapter === chapter
          ? []
          : [
              {
                id: String(chapter + 1),
                title: `${chapter + 1}. ${titleOf(text)}`,
                paragraphIndex,
              },
            ],
      ),
    [passages],
  );

  const onPracticed = useCallback(() => {
    setIndex((index) => index + 1);
  }, []);

  const open = (text: string) => {
    setSource(text);
    setIndex(0);
  };

  // A paste is cleaned and shown for editing, practice starts on submit.
  const onPaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    event.preventDefault();
    const pasted = cleanText(
      event.clipboardData.getData("text/plain"),
      options,
    );
    if (!pasted.trim()) {
      setNotice(strings.nothingTypeable);
      return;
    }
    const { selectionStart, selectionEnd } = event.currentTarget;
    setNotice(null);
    setDraft(
      draft.substring(0, selectionStart) +
        pasted +
        draft.substring(selectionEnd),
    );
  };

  const start = (text: string) => {
    if (buildPassages(text, options).length === 0) {
      setNotice(strings.nothingTypeable);
      return;
    }
    const { saved } = addToHistory(safeLocalStorage(), text);
    setHistory(readHistory(safeLocalStorage()));
    setNotice(saved ? null : strings.notSaved);
    open(text);
  };

  const passage = passages[Math.min(index, passages.length)];
  if (source != null) {
    const back = () => {
      setSource(null);
    };
    const titleActions = (
      <>
        <ChapterJump
          chapters={chapters}
          onChapter={(start) => {
            if (index === start) setRestart((n) => n + 1);
            setIndex(start);
          }}
        />
        <button type="button" onClick={back}>
          {strings.pasteAnother}
        </button>
      </>
    );
    const status = (passage != null || notice != null) && (
      <div className={styles.status}>
        {passage != null && (
          <span role="status">
            {strings.passage} {Math.min(index, passages.length - 1) + 1}/
            {passages.length}
            {chapters.length > 1
              ? ` · ${passage.chapter + 1}/${chapters.length}`
              : ""}
          </span>
        )}
        {notice != null && <span role="alert">{notice}</span>}
      </div>
    );
    if (passage == null || index >= passages.length) {
      return (
        <ScreenFrame
          title={titleOf(source)}
          context={strings.customText}
          titleActions={titleActions}
          bottomBar={status}
        >
          <p role="status">{strings.textDone}</p>
          <LessonReview
            mode={LessonType.CUSTOM.id}
            layout={keyboard.layout.id}
          />
          <div>
            <button
              type="button"
              onClick={() => {
                setIndex(0);
              }}
            >
              {strings.practiceAgain}
            </button>
          </div>
        </ScreenFrame>
      );
    }
    const scoped = settings.set(lessonProps.type, LessonType.CUSTOM);
    return (
      <SettingsContext.Provider
        value={{
          settings: scoped,
          updateSettings: (next) => {
            updateSettings(
              next.get(lessonProps.type) === LessonType.CUSTOM
                ? next.set(lessonProps.type, settings.get(lessonProps.type))
                : next,
            );
            if (next.get(lessonProps.type) !== LessonType.CUSTOM) {
              navigate("/");
            }
          },
        }}
      >
        <div ref={trainer}>
          <Practice
            key={`${index}:${restart}`}
            readingParagraph={passage.text}
            jumpToChapter={(chapter) =>
              setIndex(chapters[chapter - 1].paragraphIndex)
            }
            readingPosition={{
              chapter: passage.chapter + 1,
              chapters: chapters.length,
              unit: "paragraph",
              number: index - chapters[passage.chapter].paragraphIndex + 1,
              total:
                (chapters[passage.chapter + 1]?.paragraphIndex ??
                  passages.length) - chapters[passage.chapter].paragraphIndex,
            }}
            onPracticed={onPracticed}
            previousPassage={index > 0 ? () => setIndex(index - 1) : null}
            title={titleOf(source)}
            context={strings.customText}
            titleActions={titleActions}
            status={status}
          />
        </div>
      </SettingsContext.Provider>
    );
  }

  return (
    <ScreenFrame
      title={strings.customText}
      titleActions={
        <>
          <button
            type="button"
            disabled={draft.trim() === ""}
            onClick={() => {
              start(draft);
            }}
          >
            {strings.startTyping}
          </button>
        </>
      }
      bottomBar={notice != null && <span role="alert">{notice}</span>}
    >
      <textarea
        ref={input}
        className={styles.paste}
        aria-label={strings.pasteText}
        placeholder={strings.pasteText}
        value={draft}
        onChange={(event) => {
          setDraft(event.target.value);
        }}
        onPaste={onPaste}
      />
      <section className={styles.history}>
        <h2>{strings.pastTexts}</h2>
        {history.length === 0 ? (
          <p>{strings.noPastTexts}</p>
        ) : (
          <ul className={styles.entries}>
            {history.map((entry) => (
              <li key={entry.id}>
                <span>{entry.title}</span>
                <button
                  type="button"
                  onClick={() => {
                    setNotice(null);
                    open(entry.text);
                  }}
                >
                  {strings.practiceText}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setHistory(removeFromHistory(safeLocalStorage(), entry.id));
                  }}
                >
                  {strings.removeText}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </ScreenFrame>
  );
}
