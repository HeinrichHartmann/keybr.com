import { wordsPerLessonProp } from "@keybr/lesson";
import { useSettings } from "@keybr/settings";
import {
  Description,
  Field,
  FieldList,
  Range,
  SettingHint,
  Value,
} from "@keybr/widget";
import { type ReactNode } from "react";
import { useIntl } from "react-intl";

// Fork change (not in upstream): "Add words to lessons" (extra characters)
// became "Words per lesson" (a number of words). The texts are kept here
// instead of upstream's translation files. See docs/fork.md.
const strings = {
  en: {
    label: "Words per lesson:",
    description: "The number of words in each lesson.",
  },
  de: {
    label: "Wörter pro Lektion:",
    description: "Die Anzahl der Wörter in jeder Lektion.",
  },
} as const;

export function LessonLengthProp(): ReactNode {
  const { settings, updateSettings } = useSettings();
  const { locale } = useIntl();
  const { label, description } = locale.startsWith("de")
    ? strings.de
    : strings.en;
  const { min, max } = wordsPerLessonProp;
  return (
    <>
      <FieldList>
        <Field>{label}</Field>
        <Field>
          <Range
            size={16}
            min={min}
            max={max}
            step={wordsPerLessonProp.step}
            value={settings.get(wordsPerLessonProp)}
            onChange={(value) => {
              updateSettings(settings.set(wordsPerLessonProp, value));
            }}
          />
        </Field>
        <Field>
          <Value value={settings.get(wordsPerLessonProp)} />
        </Field>
        <SettingHint>
          <Description>{description}</Description>
        </SettingHint>
      </FieldList>
    </>
  );
}
