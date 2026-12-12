import { useIntl } from "react-intl";
import * as styles from "./PracticeContent.module.less";
import { getShellStrings } from "./strings.ts";

export function ChapterJump({
  chapters,
  onChapter,
}: {
  chapters: readonly { id: string; title: string; paragraphIndex: number }[];
  onChapter: (index: number) => void;
}) {
  const { chapter: label } = getShellStrings(useIntl().locale);
  if (chapters.length < 2) return null;
  return (
    <select
      className={styles.chapter}
      aria-label={label}
      value=""
      onKeyDown={(event) => {
        if (event.key === "Enter") event.stopPropagation();
      }}
      onChange={(event) => {
        const chapter = chapters.find(
          ({ id }) => id === event.currentTarget.value,
        );
        if (chapter) onChapter(chapter.paragraphIndex);
      }}
    >
      <option value="" disabled={true}>
        {label}
      </option>
      {chapters.map(({ id, title }) => (
        <option key={id} value={id}>
          {title}
        </option>
      ))}
    </select>
  );
}
