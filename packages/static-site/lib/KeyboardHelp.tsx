import { useEffect, useRef, useState } from "react";
import { useIntl } from "react-intl";
import * as styles from "./AppShell.module.less";

export function KeyboardHelp({ typingTest }: { typingTest: boolean }) {
  const de = useIntl().locale.startsWith("de");
  const label = de ? "Tastenkürzel" : "Keyboard shortcuts";
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const returnTo = useRef<HTMLElement | null>(null);
  const [practice, setPractice] = useState(false);
  const [chapters, setChapters] = useState(false);

  function open() {
    if (dialog.current?.open) return;
    const passage = document.querySelector("[data-practice-passage]");
    setPractice(Boolean(passage && !passage.closest("[hidden]")));
    setChapters(Boolean(passage?.hasAttribute("data-chapter-navigation")));
    dialog.current?.showModal();
  }
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target;
      if (
        event.key !== "?" ||
        event.defaultPrevented ||
        event.isComposing ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        !(target instanceof HTMLElement) ||
        target.isContentEditable ||
        target.closest(
          "input, textarea, select, [role=textbox], [contenteditable=true], dialog, [role=dialog]",
        ) ||
        document.querySelector("dialog[open]")
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      if (event.repeat) return;
      returnTo.current = target;
      open();
    }
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, []);

  const rows = [
    [
      "?",
      de
        ? "Tastenkürzel anzeigen (außerhalb von Textfeldern)"
        : "Show shortcuts (outside text fields)",
    ],
    [
      "Tab / Shift + Tab",
      de
        ? "Nächstes / vorheriges Bedienelement"
        : "Focus the next / previous control",
    ],
    ...(practice
      ? [
          [
            "← / →",
            de
              ? "Im Schreibfeld: vorheriger / nächster Abschnitt"
              : "In the typing area: previous / next passage",
          ],
          [
            "Esc",
            de ? "Aktuelle Lektion neu starten" : "Restart the current lesson",
          ],
          [
            "Enter",
            de
              ? "Schreibfeld fokussieren; bei „Weiter“ fortfahren"
              : "Focus the typing area, or activate Continue when shown",
          ],
        ]
      : []),
    ...(practice && chapters
      ? [
          [
            "↑ / ↓",
            de
              ? "Im Schreibfeld: vorheriges / nächstes Kapitel"
              : "In the typing area: previous / next chapter",
          ],
        ]
      : []),
    ...(typingTest
      ? [
          [
            "Enter",
            de
              ? "Im Testergebnis: nächsten Test starten"
              : "On the results screen: start the next test",
          ],
        ]
      : []),
    ["Esc", de ? "Diese Übersicht schließen" : "Close this cheat sheet"],
  ];
  return (
    <>
      <button
        ref={trigger}
        className={styles.helpButton}
        type="button"
        aria-label={label}
        aria-haspopup="dialog"
        title={`${label} (?)`}
        onPointerDown={() => {
          returnTo.current =
            document.activeElement instanceof HTMLElement
              ? document.activeElement
              : null;
        }}
        onClick={(event) => {
          if (event.detail === 0) returnTo.current = trigger.current;
          open();
        }}
      >
        ?
      </button>
      <dialog
        ref={dialog}
        className={styles.helpDialog}
        aria-labelledby="keyboard-help-title"
        onClose={() => {
          (returnTo.current?.isConnected
            ? returnTo.current
            : trigger.current
          )?.focus({ preventScroll: true });
          returnTo.current = null;
        }}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.key === "Escape") {
            event.preventDefault();
            dialog.current?.close();
          }
        }}
      >
        <h2 id="keyboard-help-title">{label}</h2>
        <dl>
          {rows.map(([key, description]) => (
            <div key={description}>
              <dt>
                <kbd>{key}</kbd>
              </dt>
              <dd>{description}</dd>
            </div>
          ))}
        </dl>
        <button type="button" onClick={() => dialog.current?.close()}>
          {de ? "Schließen" : "Close"}
        </button>
      </dialog>
    </>
  );
}
