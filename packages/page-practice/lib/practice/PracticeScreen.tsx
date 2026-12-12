import { catchError } from "@keybr/debug";
import { keyboardProps, KeyboardProvider } from "@keybr/keyboard";
import { schedule } from "@keybr/lang";
import { BooksLesson, type Lesson, matchingProps } from "@keybr/lesson";
import { LessonLoader } from "@keybr/lesson-loader";
import { LoadingProgress } from "@keybr/pages-shared";
import { type Result, useResults } from "@keybr/result";
import {
  Settings,
  SettingsContext,
  type SettingsContextProps,
  useSettings,
} from "@keybr/settings";
import { hardModeProp, textDisplayProps } from "@keybr/textinput";
import { soundProps } from "@keybr/textinput-sounds";
import { useContext, useEffect, useMemo, useState } from "react";
import { BookmarksContext } from "./bookmarks.ts";
import { LessonCompletedContext } from "./completed.ts";
import { Controller } from "./Controller.tsx";
import { displayEvent, Progress } from "./state/index.ts";

export function PracticeScreen() {
  const live = useSettings();
  // The loaders key a lesson by Settings identity. Keep presentation-only
  // changes out of that identity, but give the controls the live settings.
  const lessonKey = useMemo(() => {
    const json = live.settings.toJSON();
    for (const prop of [
      ...Object.values(textDisplayProps),
      ...Object.values(soundProps),
      ...Object.values(matchingProps),
      hardModeProp,
      keyboardProps.colors,
      keyboardProps.pointers,
    ]) {
      delete json[prop.key];
    }
    return JSON.stringify(json);
  }, [live.settings]);
  const settings = useMemo(
    () => new Settings(JSON.parse(lessonKey)),
    [lessonKey],
  );
  return (
    <SettingsContext.Provider value={{ ...live, settings }}>
      <KeyboardProvider>
        <LessonLoader>
          {(lesson) => <ProgressUpdater lesson={lesson} live={live} />}
        </LessonLoader>
      </KeyboardProvider>
    </SettingsContext.Provider>
  );
}

function ProgressUpdater({
  lesson,
  live,
}: {
  readonly lesson: Lesson;
  readonly live: SettingsContextProps;
}) {
  const bookmarks = useContext(BookmarksContext);
  const onCompleted = useContext(LessonCompletedContext);
  const { results, appendResults } = useResults();
  const [progress, { total, current }] = useProgress(lesson, results);
  if (progress == null) {
    return <LoadingProgress total={total} current={current} />;
  } else {
    return (
      <SettingsContext.Provider value={live}>
        <Controller
          progress={progress}
          onResult={(result) => {
            onCompleted?.(result);
            if (lesson instanceof BooksLesson) bookmarks?.save(lesson);
            if (result.validate()) {
              progress.append(result, displayEvent);
              appendResults([result]);
            }
          }}
        />
      </SettingsContext.Provider>
    );
  }
}

function useProgress(lesson: Lesson, results: readonly Result[]) {
  const bookmarks = useContext(BookmarksContext);
  const { settings } = useSettings();
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState({ total: 0, current: 0 });
  const progress = useMemo(() => {
    if (bookmarks && lesson instanceof BooksLesson) {
      lesson.wordIndex = bookmarks.restore(lesson);
    }
    return new Progress(settings, lesson);
  }, [settings, lesson, bookmarks]);
  useEffect(() => {
    // Populating the progress object can take a long time, so we do this
    // asynchronously, interleaved with the browser event loop to avoid
    // freezing of the UI.
    const controller = new AbortController();
    const { signal } = controller;
    schedule(progress.seedAsync(lesson.filter(results), setLoading), { signal })
      .then(() => setDone(true))
      .catch(catchError);
    return () => {
      controller.abort();
    };
  }, [progress, lesson, results]);
  return [done ? progress : null, loading] as const;
}
