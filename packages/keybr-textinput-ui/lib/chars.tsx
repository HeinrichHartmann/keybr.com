import {
  Attr,
  type Char,
  type TextDisplaySettings,
  WhitespaceStyle,
} from "@keybr/textinput";
import { soundOfKey } from "@keybr/textinput-sounds";
import { type CodePoint } from "@keybr/unicode";
import { type ReactNode } from "react";
import * as styles from "./chars.module.less";
import { getTextStyle } from "./styles.ts";

export function renderChars(
  settings: TextDisplaySettings,
  chars: readonly Char[],
  music = false,
): ReactNode[] {
  const nodes: ReactNode[] = [];
  type Span = {
    chars: CodePoint[];
    attrs: number;
    cls: string | null;
    ink?: string;
  };
  let span: Span = { chars: [], attrs: 0, cls: null };
  const pushSpan = (nextSpan: Span) => {
    if (span.chars.length > 0) {
      nodes.push(
        <span
          key={nodes.length}
          className={getClassName(span)}
          {...(span.ink && { "data-sound-ink": span.ink })}
          style={getTextStyle(span, /* special= */ false)}
        >
          {String.fromCodePoint(...span.chars)}
        </span>,
      );
    }
    span = nextSpan;
  };
  for (let i = 0; i < chars.length; i++) {
    const { codePoint, attrs, cls = null } = chars[i];
    if (codePoint > 0x0020) {
      const ink = music
        ? soundInk(chars, i, settings.language.id === "de")
        : undefined;
      if (span.attrs !== attrs || span.cls !== cls || span.ink !== ink) {
        pushSpan({ chars: [], attrs, cls, ink });
      }
      span.chars.push(codePoint);
    } else {
      pushSpan({ chars: [], attrs, cls });
      nodes.push(
        <span
          key={nodes.length}
          className={getClassName(span)}
          style={getTextStyle(span, /* special= */ true)}
        >
          {specialChar(settings.whitespaceStyle, codePoint)}
        </span>,
      );
    }
  }
  pushSpan({ chars: [], attrs: 0, cls: null });
  return nodes;
}

function soundInk(chars: readonly Char[], i: number, german: boolean) {
  const letter = String.fromCodePoint(chars[i].codePoint).toLowerCase();
  if (
    german &&
    (letter === "ß" ||
      (letter === "c" &&
        String.fromCodePoint(chars[i - 1]?.codePoint ?? 0).toLowerCase() ===
          "s" &&
        String.fromCodePoint(chars[i + 1]?.codePoint ?? 0).toLowerCase() ===
          "h"))
  ) {
    return "held";
  }
  switch (soundOfKey(letter)?.kind) {
    case "vowel":
      return "open";
    case "fricative":
    case "liquid":
    case "nasal":
      return "held";
    case "stop":
      return "tap";
    default:
      return undefined;
  }
}

export function specialChar(
  whitespaceStyle: WhitespaceStyle,
  codePoint: CodePoint,
) {
  switch (codePoint) {
    case 0x0009:
      return "\uE002";
    case 0x000a:
      return "\uE003";
    case 0x0020:
      switch (whitespaceStyle) {
        case WhitespaceStyle.Bar:
          return "\uE001";
        case WhitespaceStyle.Bullet:
          return "\uE000";
        default:
          return "\u00A0";
      }
    default:
      return `U+${codePoint.toString(16).padStart(4, "0")}`;
  }
}

function getClassName({ attrs }: { readonly attrs: Attr }) {
  attrs &= ~Attr.Retry;
  if (
    attrs === Attr.Hit ||
    attrs === Attr.Miss ||
    attrs === Attr.Garbage ||
    attrs === Attr.Revealed
  ) {
    return styles.ink;
  }
  if (attrs === Attr.Cursor) {
    return styles.cursor;
  }
  return attrs === Attr.Normal ? styles.guide : undefined;
}

const cursorSelector = `.${styles.cursor}`;

export function findCursor(container: HTMLElement): HTMLElement | null {
  return container.querySelector<HTMLElement>(cursorSelector) ?? null;
}
