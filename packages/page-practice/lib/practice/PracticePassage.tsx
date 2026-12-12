import { matchingProps } from "@keybr/lesson";
import { useSettings } from "@keybr/settings";
import { HardMode, type TextInput } from "@keybr/textinput";
import { TextArea } from "@keybr/textinput-ui";
import { HotkeysEnabledContext, useWindowEvent } from "@keybr/widget";
import {
  type ComponentProps,
  type ReactNode,
  useContext,
  useLayoutEffect,
  useRef,
} from "react";
import * as studio from "./Studio.module.less";

export function PracticePassage({
  id,
  keyboardVisible = false,
  poem,
  size = "X2",
  band,
  finished = false,
  preview = false,
  focusRef,
  retry,
  ...props
}: ComponentProps<typeof TextArea> & {
  id?: string;
  keyboardVisible?: boolean;
  band?: ReactNode;
  finished?: boolean;
  retry?: TextInput["retry"];
}) {
  const slotRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!retry) return;
    const passage = textRef.current!;
    const bandInk =
      retry.mode === HardMode.Lesson
        ? "[data-typing-band] :is(strong, [data-distance])"
        : "[data-typing-band] strong";
    const targets = passage.querySelectorAll<HTMLElement>(
      `[data-retry-word] > span:not([aria-hidden]), ${bandInk}`,
    );
    const animations = Array.from(targets, (target) =>
      target.animate([{ color: "#dc282d" }, {}], {
        duration: 350,
        easing: "ease-out",
      }),
    );
    return () => animations.forEach((animation) => animation.cancel());
  }, [retry]);
  const enabled = useContext(HotkeysEnabledContext);
  const { settings } = useSettings();
  const showCapitals = !preview && settings.get(matchingProps.showCapitals);
  useWindowEvent(
    "keydown",
    (event) => {
      const target = event.target;
      if (
        preview ||
        finished ||
        props.demo ||
        !enabled ||
        !focusRef?.current ||
        event.defaultPrevented ||
        event.isComposing ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        (event.key.length !== 1 && event.key !== "Dead") ||
        !(target instanceof HTMLElement) ||
        (target !== document.body &&
          target !== document.documentElement &&
          !slotRef.current?.closest("section")?.contains(target)) ||
        target.isContentEditable ||
        target.closest(
          "input, textarea, select, [role=textbox], [role=menu], [role=listbox], [role=dialog], dialog, [aria-expanded=true]",
        ) ||
        (event.key === " " && target.closest("button, a, [role=button]")) ||
        !slotRef.current?.getClientRects().length
      )
        return;
      // Move focus before the browser delivers this key's native input event.
      focusRef.current.focus();
    },
    true,
  );
  useLayoutEffect(() => {
    if (keyboardVisible) return;
    const lesson = slotRef.current!;
    const passage = textRef.current!;
    // Center on the viewport without overlapping surrounding controls.
    const align = () => {
      const slot = lesson.getBoundingClientRect();
      if (!slot.height) return;
      const top = slot.top + window.scrollY;
      if (preview)
        lesson.style.minBlockSize = `${Math.max(0, window.innerHeight - 2 * top)}px`;
      const center = top + slot.height / 2;
      const space = Math.max(
        0,
        (slot.height - passage.getBoundingClientRect().height) / 2,
      );
      const offset = Math.max(
        -space,
        Math.min(space, window.innerHeight / 2 - center),
      );
      lesson.style.setProperty("--passage-offset", `${offset}px`);
    };
    const observer = new ResizeObserver(align);
    observer.observe(lesson);
    observer.observe(passage);
    observer.observe(document.body);
    window.addEventListener("resize", align);
    align();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", align);
      lesson.style.removeProperty("--passage-offset");
    };
  }, [preview, keyboardVisible]);
  return (
    <div
      ref={slotRef}
      id={id}
      className={studio.lesson}
      data-poetry={poem ? true : undefined}
      data-capitals={showCapitals || undefined}
      lang={props.settings.language.id}
      data-focus-band={band ? "" : undefined}
      data-practice-passage={preview || props.demo ? undefined : ""}
    >
      <div ref={textRef} className={studio.text}>
        <TextArea
          {...props}
          focusRef={focusRef}
          preview={preview}
          poem={poem && { ...poem, showCapitals }}
          size={size}
        />
        {band}
      </div>
    </div>
  );
}
