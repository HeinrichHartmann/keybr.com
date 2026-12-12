import { matchingProps, practiceMatching } from "@keybr/lesson";
import { names } from "@keybr/lesson-ui";
import { AppearanceToolContext } from "@keybr/pages-shared";
import { useSettings } from "@keybr/settings";
import { HardMode, hardModeProp } from "@keybr/textinput";
import { PlaySounds, soundProps } from "@keybr/textinput-sounds";
import { FontSizePicker } from "@keybr/textinput-ui";
import { Icon, IconButton, useView } from "@keybr/widget";
import {
  mdiChartBar,
  mdiCog,
  mdiComma,
  mdiFormatLetterCaseLower,
  mdiFormatLetterCaseUpper,
  mdiHelpCircleOutline,
  mdiKeyboardOutline,
  mdiRepeat,
  mdiRepeatOff,
  mdiRepeatOnce,
  mdiRestart,
  mdiSkipNext,
  mdiSkipPrevious,
  mdiTextBoxSearchOutline,
  mdiVolumeHigh,
  mdiVolumeOff,
} from "@mdi/js";
import { useContext } from "react";
import { useIntl } from "react-intl";
import { views } from "../views.tsx";
import * as styles from "./Controls.module.less";
import { PracticeFrameContext } from "./frame.ts";
import {
  hasKeyboard,
  hasStatistics,
  practiceView,
  type View,
} from "./keyboard-visibility.tsx";
import { WordCountDial } from "./WordCountDial.tsx";

const labels = {
  en: {
    toolbar: "Practice toolbar",
    previous: "Previous passage",
    keyboard: "Keyboard",
    statistics: "Statistics",
    focusBand: "Word focus band",
    skipPunctuation: "Skip punctuation",
    acceptLowercase: "Accept lowercase for capital letters",
    hardMode: [
      "Hard mode off. Click to retry the word on error.",
      "Retry word on error. Click to retry the lesson.",
      "Retry lesson on error. Click to turn hard mode off.",
    ],
    sound: "Keyboard sounds",
  },
  de: {
    toolbar: "Übungswerkzeuge",
    previous: "Vorheriger Abschnitt",
    keyboard: "Tastatur",
    statistics: "Statistik",
    focusBand: "Wortfokus",
    skipPunctuation: "Satzzeichen überspringen",
    acceptLowercase: "Kleinbuchstaben statt Großbuchstaben akzeptieren",
    hardMode: [
      "Fehlermodus aus. Klicken, um das Wort bei Fehlern zu wiederholen.",
      "Wort bei Fehlern wiederholen. Klicken für die ganze Lektion.",
      "Lektion bei Fehlern wiederholen. Klicken zum Ausschalten.",
    ],
    sound: "Tastaturklänge",
  },
};

export function Controls({
  view,
  onChangeView,
  focusBand,
  onToggleFocusBand,
  onResumeTyping,
  onResetLesson,
  onPreviousLesson,
  onSkipLesson,
  onHelp,
}: {
  view: View;
  onChangeView: (view: View) => void;
  focusBand: boolean;
  onToggleFocusBand: () => void;
  onResumeTyping: () => void;
  onResetLesson: () => void;
  onPreviousLesson: (() => void) | null;
  onSkipLesson: () => void;
  onHelp: () => void;
}) {
  const { locale, formatMessage } = useIntl();
  const s = locale.startsWith("de") ? labels.de : labels.en;
  const de = locale.startsWith("de");
  const { setView } = useView(views);
  const frame = useContext(PracticeFrameContext);
  const appearance = useContext(AppearanceToolContext);
  const { settings, updateSettings } = useSettings();
  const mode = settings.get(soundProps.playSounds);
  const matching = practiceMatching(settings);
  const hardMode = settings.get(hardModeProp);
  return (
    <div
      id={names.controls}
      role="toolbar"
      aria-label={s.toolbar}
      className={styles.controls}
      onChange={(event) => {
        if (
          event.target instanceof HTMLSelectElement &&
          event.currentTarget.contains(event.target)
        ) {
          onResumeTyping();
        }
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.stopPropagation();
      }}
    >
      <div className={styles.group}>
        <IconButton
          title={
            de
              ? "Bildschirmtastatur ein- oder ausblenden."
              : "Show or hide the on-screen keyboard."
          }
          aria-label={s.keyboard}
          aria-pressed={hasKeyboard(view)}
          icon={<Icon shape={mdiKeyboardOutline} />}
          onClick={() =>
            onChangeView(practiceView(!hasKeyboard(view), hasStatistics(view)))
          }
        />
        <IconButton
          title={
            de
              ? "Übungsstatistik ein- oder ausblenden."
              : "Show or hide practice metrics."
          }
          aria-label={s.statistics}
          aria-pressed={hasStatistics(view)}
          icon={<Icon shape={mdiChartBar} />}
          onClick={() =>
            onChangeView(practiceView(hasKeyboard(view), !hasStatistics(view)))
          }
        />
        {appearance?.handsFree}
        <IconButton
          title={
            de
              ? "Das aktuelle Wort in einer eigenen Zeile hervorheben."
              : "Highlight the current word in a separate reading strip."
          }
          aria-label={s.focusBand}
          aria-pressed={focusBand}
          icon={<Icon shape={mdiTextBoxSearchOutline} />}
          onClick={onToggleFocusBand}
        />
      </div>
      {frame.toolbar}
      <div className={styles.group}>
        <IconButton
          title={
            de
              ? "Satzzeichen und Text in Klammern beim Tippen überspringen."
              : "Skip punctuation and parenthetical notes without hiding them."
          }
          aria-label={s.skipPunctuation}
          aria-pressed={matching.skipPunctuation}
          icon={<Icon shape={mdiComma} />}
          onClick={() => {
            updateSettings(
              settings.set(
                matchingProps.skipPunctuation,
                !matching.skipPunctuation,
              ),
            );
            onResumeTyping();
          }}
        />
        <IconButton
          title={
            matching.showCapitals
              ? de
                ? "Nur Großbuchstaben. Klicken für Originalschreibung."
                : "Showing capitals. Click to restore exact case."
              : matching.acceptLowercase
                ? de
                  ? "Kleinbuchstaben erlaubt. Klicken für Anzeige in Großbuchstaben."
                  : "Lowercase accepted. Click to show all capitals."
                : de
                  ? "Originalschreibung. Klicken, um Kleinbuchstaben zu erlauben."
                  : "Exact case. Click to accept lowercase."
          }
          aria-label={
            matching.showCapitals
              ? de
                ? "Alles in Großbuchstaben anzeigen"
                : "Show all capitals"
              : s.acceptLowercase
          }
          data-capitals={matching.showCapitals || undefined}
          aria-pressed={matching.acceptLowercase}
          icon={
            <Icon
              shape={
                matching.showCapitals
                  ? mdiFormatLetterCaseUpper
                  : mdiFormatLetterCaseLower
              }
            />
          }
          onClick={() => {
            updateSettings(
              settings
                .set(matchingProps.acceptLowercase, !matching.showCapitals)
                .set(
                  matchingProps.showCapitals,
                  matching.acceptLowercase && !matching.showCapitals,
                ),
            );
            onResumeTyping();
          }}
        />
        <IconButton
          title={s.hardMode[hardMode]}
          aria-label={s.hardMode[hardMode]}
          aria-pressed={hardMode !== HardMode.Off}
          icon={
            <Icon shape={[mdiRepeatOff, mdiRepeatOnce, mdiRepeat][hardMode]} />
          }
          onClick={() => {
            updateSettings(
              settings.set(
                hardModeProp,
                [HardMode.Word, HardMode.Lesson, HardMode.Off][hardMode],
              ),
            );
            onResumeTyping();
          }}
        />
      </div>
      <div className={styles.group}>
        {frame.fontPicker}
        <FontSizePicker />
      </div>
      <WordCountDial />
      <div className={styles.group}>
        <IconButton
          title={
            de
              ? "Tastaturklänge ein- oder ausschalten."
              : "Toggle keyboard sounds."
          }
          aria-label={s.sound}
          aria-pressed={mode !== PlaySounds.None}
          icon={
            <Icon
              shape={mode === PlaySounds.None ? mdiVolumeOff : mdiVolumeHigh}
            />
          }
          onClick={() => {
            updateSettings(
              mode === PlaySounds.None
                ? settings.set(
                    soundProps.playSounds,
                    settings.get(soundProps.unmutedMode),
                  )
                : settings
                    .set(soundProps.unmutedMode, mode)
                    .set(soundProps.playSounds, PlaySounds.None),
            );
            onResumeTyping();
          }}
        />
        {appearance == null && (
          <IconButton
            icon={<Icon shape={mdiCog} />}
            title={formatMessage({
              id: "practice.widget.settings.description",
              defaultMessage:
                "Change lesson settings, configure language, keyboard layout, etc.",
            })}
            onClick={() => setView("settings")}
          />
        )}
        <IconButton
          icon={<Icon shape={mdiHelpCircleOutline} />}
          title={formatMessage({
            id: "practice.widget.showTour.description",
            defaultMessage: "Show a guided tour with help slides.",
          })}
          onClick={onHelp}
        />
      </div>
      <div className={styles.actions}>
        <IconButton
          title={
            onPreviousLesson
              ? de
                ? "Zum vorherigen Abschnitt wechseln (←)."
                : "Go back to the previous passage (←)."
              : de
                ? "Kein vorheriger Abschnitt."
                : "No previous passage."
          }
          aria-label={s.previous}
          aria-keyshortcuts="ArrowLeft"
          icon={<Icon shape={mdiSkipPrevious} />}
          disabled={!onPreviousLesson}
          onClick={onPreviousLesson ?? undefined}
        />
        <IconButton
          icon={<Icon shape={mdiRestart} />}
          aria-keyshortcuts="Escape"
          title={
            de
              ? "Aktuelle Lektion neu starten (Esc)."
              : "Reset the current lesson (Esc)."
          }
          onClick={onResetLesson}
        />
        <IconButton
          icon={<Icon shape={mdiSkipNext} />}
          aria-keyshortcuts="ArrowRight"
          title={
            de
              ? "Zum nächsten Abschnitt wechseln (→)."
              : "Skip to the next passage (→)."
          }
          onClick={onSkipLesson}
        />
      </div>
      {appearance && (
        <div className={styles.appearance}>
          {appearance.picker}
          {appearance.settings}
        </div>
      )}
    </div>
  );
}
