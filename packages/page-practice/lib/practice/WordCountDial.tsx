import { lessonProps, LessonType, wordsPerLessonProp } from "@keybr/lesson";
import { ToolbarPicker } from "@keybr/pages-shared";
import { useSettings } from "@keybr/settings";
import { mdiMenuDown } from "@mdi/js";
import { useContext, useState } from "react";
import { useIntl } from "react-intl";
import * as styles from "./Controls.module.less";
import { PracticeFrameContext } from "./frame.ts";

export function WordCountDial() {
  const { settings, updateSettings } = useSettings();
  const { readingParagraph } = useContext(PracticeFrameContext);
  const { locale } = useIntl();
  const type = settings.get(lessonProps.type);
  if (
    type === LessonType.CODE ||
    type === LessonType.NUMBERS ||
    type === LessonType.BOOKS ||
    readingParagraph != null
  )
    return null;
  const value = settings.get(wordsPerLessonProp);
  const german = locale.startsWith("de");
  const label = german ? "Wörter pro Lektion" : "Words per lesson";
  const unit = german ? "Wörter" : "words";
  const commit = (count: number) => {
    if (count === value) return;
    updateSettings(settings.set(wordsPerLessonProp, count));
  };
  return (
    <div className={styles.group}>
      <ToolbarPicker
        label={`${value} ${unit}: ${label}`}
        help={
          german
            ? "Anzahl der Wörter pro Lektion ändern."
            : "Change the number of words in each lesson."
        }
        value={`${value} ${unit}`}
        icon={mdiMenuDown}
      >
        {() => (
          <div className={styles.panel}>
            <WordCountSlider label={label} value={value} commit={commit} />
          </div>
        )}
      </ToolbarPicker>
    </div>
  );
}

function WordCountSlider({
  label,
  value,
  commit,
}: {
  label: string;
  value: number;
  commit: (count: number) => void;
}) {
  const [drag, setDrag] = useState<number | null>(null);
  return (
    <label className={styles.wordCount}>
      {label}
      <span>{drag ?? value}</span>
      <input
        type="range"
        aria-label={label}
        min={wordsPerLessonProp.min}
        max={wordsPerLessonProp.max}
        step={wordsPerLessonProp.step}
        value={drag ?? value}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setDrag(value);
        }}
        onChange={(e) => {
          const count = e.currentTarget.valueAsNumber;
          if (drag == null) commit(count);
          else setDrag(count);
        }}
        onPointerUp={(e) => {
          if (drag != null) commit(e.currentTarget.valueAsNumber);
          setDrag(null);
        }}
        onPointerCancel={() => setDrag(null)}
      />
    </label>
  );
}
