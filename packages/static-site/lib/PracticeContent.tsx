import { KeyboardOptions } from "@keybr/keyboard";
import { lessonProps, LessonType } from "@keybr/lesson";
import { type PracticeFrame } from "@keybr/page-practice";
import { SettingsContext, useSettings } from "@keybr/settings";
import { type ComponentType, useMemo, useState } from "react";
import { useIntl } from "react-intl";
import { Link, Navigate, useNavigate } from "react-router";
import { bookmarks } from "./bookmarks.ts";
import { ChapterJump } from "./ChapterJump.tsx";
import { collectionPath, findEntry } from "./collections.ts";
import { openBook, selectBook, selectedBook } from "./library.ts";
import * as styles from "./PracticeContent.module.less";
import { getShellStrings } from "./strings.ts";

export function PracticeContent({
  mode,
  practice: Practice,
}: {
  readonly mode?: LessonType;
  readonly practice: ComponentType<PracticeFrame>;
}) {
  const { locale } = useIntl();
  const strings = getShellStrings(locale);
  const { settings, updateSettings } = useSettings();
  const { language } = KeyboardOptions.from(settings);
  const book = selectedBook(settings, language);
  const navigate = useNavigate();
  const [chapterJump, setChapterJump] = useState(0);
  const active = mode ?? settings.get(lessonProps.type);
  const scoped = useMemo(() => {
    const next =
      mode === LessonType.BOOKS && book ? openBook(settings, book) : settings;
    return next.get(lessonProps.type) === active
      ? next
      : next.set(lessonProps.type, active);
  }, [settings, mode, book, active]);
  if (!mode) {
    if (active === LessonType.GUIDED)
      return <Navigate to="/guided" replace={true} />;
    if (active === LessonType.WORDLIST)
      return <Navigate to="/words" replace={true} />;
    if (active === LessonType.BOOKS && book)
      return <Navigate to="/books" replace={true} />;
  }
  if (mode === LessonType.BOOKS && !book) {
    return <Navigate to="/books/pick" replace={true} />;
  }
  return (
    <SettingsContext.Provider
      value={{
        settings: scoped,
        updateSettings: (next) => {
          const nextBook = next.get(lessonProps.books.book);
          updateSettings(
            active === LessonType.BOOKS &&
              nextBook !== scoped.get(lessonProps.books.book)
              ? selectBook(next, nextBook)
              : next,
          );
          if (mode && next.get(lessonProps.type) !== mode) navigate("/");
        },
      }}
    >
      {active === LessonType.BOOKS && book ? (
        <Practice
          key={`${book.id}:${chapterJump}`}
          title={book.title}
          {...readingFrame(book, locale, (paragraphIndex) => {
            bookmarks.reset(book, paragraphIndex);
            if (paragraphIndex === scoped.get(lessonProps.books.paragraphIndex))
              setChapterJump((n) => n + 1);
            updateSettings(
              scoped.set(lessonProps.books.paragraphIndex, paragraphIndex),
            );
          })}
        />
      ) : (
        <Practice
          key={mode?.id}
          title={
            mode === LessonType.GUIDED
              ? strings.guided
              : mode === LessonType.WORDLIST
                ? strings.words
                : undefined
          }
        />
      )}
    </SettingsContext.Provider>
  );
}

/** The breadcrumbs return to the library; chapter jumps stay within the book. */
function readingFrame(
  book: { readonly id: string },
  locale: string,
  onChapter: (paragraphIndex: number) => void,
): PracticeFrame {
  const strings = getShellStrings(locale);
  const entry = findEntry(book.id);
  const chapters = entry?.chapters ?? [];
  return {
    jumpToChapter: (chapter) => onChapter(chapters[chapter - 1].paragraphIndex),
    context: (
      <nav className={styles.crumbs} aria-label={strings.libraryLocation}>
        <Link to="/books/pick">{strings.books}</Link>
        {collectionPath(entry?.collection ?? "", locale).map(
          ({ id, title }) => (
            <span key={id}>
              <span aria-hidden="true">/</span>
              <Link to={`/books/pick/${id}`}>{title}</Link>
            </span>
          ),
        )}
      </nav>
    ),
    titleActions: chapters.length > 1 && (
      <ChapterJump chapters={chapters} onChapter={onChapter} />
    ),
  };
}
