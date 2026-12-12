import {
  Attr,
  type Char,
  charArraysAreEqual,
  Impression,
  type Line,
  type LineList,
  type TextDisplaySettings,
  textDisplaySettings,
  verseBreak,
} from "@keybr/textinput";
import { useTheme } from "@keybr/themes";
import { clsx } from "clsx";
import {
  type ComponentType,
  type CSSProperties,
  memo,
  type ReactNode,
  useLayoutEffect,
  useRef,
} from "react";
import * as charsStyles from "./chars.module.less";
import { renderChars } from "./chars.tsx";
import { Cursor } from "./Cursor.tsx";
import { textItemStyle } from "./styles.ts";
import * as styles from "./TextLines.module.less";

export type TextLineSize = "X0" | "X1" | "X2" | "X3";

export const TextLines = memo(function TextLines({
  settings = textDisplaySettings,
  lines,
  wrap = true,
  size = "X0",
  lineTemplate: LineTemplate,
  cursor,
  focus,
}: {
  readonly lines: LineList;
  readonly settings?: TextDisplaySettings;
  readonly wrap?: boolean;
  readonly size?: TextLineSize;
  readonly lineTemplate?: ComponentType<any>;
  readonly cursor: boolean;
  readonly focus: boolean;
}): ReactNode {
  const { color } = useTheme();
  const illuminated = color === "gothic" || color === "gothic-light";
  const className = clsx(
    styles.root,
    settings.boldInk && styles.boldInk,
    settings.outlineGuides && charsStyles.outline,
    settings.impression === Impression.Subtle && charsStyles.subtle,
    settings.impression === Impression.Strong && charsStyles.strong,
    wrap ? styles.wrap : styles.nowrap,
    focus ? styles.focus : styles.blur,
    size === "X0" && styles.size_X0,
    size === "X1" && styles.size_X1,
    size === "X2" && styles.size_X2,
    size === "X3" && styles.size_X3,
  );
  const children = lines.lines.map(({ text, chars, ...props }: Line, index) =>
    LineTemplate != null ? (
      <LineTemplate key={text} {...props}>
        <TextLine
          key={text}
          settings={settings}
          chars={chars}
          className={className}
          illuminated={illuminated && index === 0}
          music={color === "music"}
          style={settings.font.cssProperties}
        />
      </LineTemplate>
    ) : (
      <TextLine
        key={text}
        settings={settings}
        chars={chars}
        className={className}
        illuminated={illuminated && index === 0}
        music={color === "music"}
        style={settings.font.cssProperties}
      />
    ),
  );
  return cursor ? <Cursor settings={settings}>{children}</Cursor> : children;
});

const TextLine = memo(
  function TextLine({
    settings,
    chars,
    className,
    illuminated,
    music,
    style,
  }: {
    readonly settings: TextDisplaySettings;
    readonly chars: readonly Char[];
    readonly className: string;
    readonly illuminated: boolean;
    readonly music: boolean;
    readonly style: CSSProperties;
  }): ReactNode {
    const items: Char[][] = [];
    let itemChars: Char[] = [];
    let ws = false;
    for (let i = 0; i < chars.length; i++) {
      const char = chars[i];
      switch (char.codePoint) {
        case 0x0009:
        case 0x000a:
        case 0x0020:
          ws = true;
          break;
        default:
          if (ws) {
            if (itemChars.length > 0) {
              items.push(itemChars);
              itemChars = [];
            }
            ws = false;
          }
          break;
      }
      itemChars.push(char);
    }
    if (itemChars.length > 0) {
      items.push(itemChars);
      itemChars = [];
    }
    const initialEnd = illuminated
      ? (items[0]?.findIndex(({ codePoint }) =>
          /\p{L}/u.test(String.fromCodePoint(codePoint)),
        ) ?? -1) + 1
      : 0;
    if (initialEnd > 0 && initialEnd < items[0].length) {
      const remainder = items[0].splice(initialEnd);
      items.splice(1, 0, remainder);
    }
    return (
      <div
        className={className}
        style={style}
        dir={settings.language.direction}
      >
        {music && <MusicStaff />}
        {items.map((chars, index) => (
          <TextItem
            key={index}
            settings={settings}
            chars={chars}
            initial={initialEnd > 0 && index === 0}
            music={music}
          />
        ))}
      </div>
    );
  },
  (prevProps, nextProps) =>
    prevProps.settings === nextProps.settings &&
    prevProps.illuminated === nextProps.illuminated &&
    prevProps.music === nextProps.music &&
    charArraysAreEqual(prevProps.chars, nextProps.chars) && // deep equality
    prevProps.className === nextProps.className,
);

function MusicStaff() {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const layer = ref.current!;
    const line = layer.parentElement!;
    function align() {
      const top = layer.getBoundingClientRect().top;
      const rows = new Set(
        Array.from(
          line.querySelectorAll(`.${styles.baseline}`),
          (mark) => mark.getBoundingClientRect().top - top,
        ),
      );
      while (layer.children.length > rows.size) layer.lastChild!.remove();
      let index = 0;
      for (const y of rows) {
        const row =
          layer.childNodes[index++] ??
          layer.appendChild(document.createElement("div"));
        if (row instanceof HTMLElement) row.style.top = `${y}px`;
      }
    }
    align();
    const resize = new ResizeObserver(align);
    resize.observe(line);
    document.fonts.addEventListener("loadingdone", align);
    return () => {
      resize.disconnect();
      document.fonts.removeEventListener("loadingdone", align);
    };
  }, []);
  return <div ref={ref} className={styles.staffLayer} aria-hidden="true" />;
}

const TextItem = memo(
  function TextItem({
    settings,
    chars,
    initial,
    music,
  }: {
    readonly settings: TextDisplaySettings;
    readonly chars: readonly Char[];
    readonly initial: boolean;
    readonly music: boolean;
  }): ReactNode {
    return (
      <>
        <span
          style={textItemStyle}
          data-retry-word={chars.some((c) => c.attrs & Attr.Retry) || undefined}
          className={initial ? styles.initial : undefined}
        >
          {music && <span className={styles.baseline} aria-hidden="true" />}
          {renderChars(settings, chars, music)}
        </span>
        {chars.at(-1)?.cls === verseBreak.cls && <br />}
      </>
    );
  },
  (prevProps, nextProps) =>
    prevProps.settings === nextProps.settings &&
    prevProps.initial === nextProps.initial &&
    prevProps.music === nextProps.music &&
    charArraysAreEqual(prevProps.chars, nextProps.chars), // deep equality
);
