import { test } from "node:test";
import { Language } from "@keybr/keyboard";
import { Attr, textDisplaySettings } from "@keybr/textinput";
import { isValidElement } from "react";
import { deepEqual } from "rich-assert";
import { renderChars } from "./chars.tsx";

const hitStyle = {
  color: "var(--textinput--hit__color)",
};

test("music ink follows sound families without changing error feedback", () => {
  const chars = Array.from("Schämp!", (letter) => ({
    codePoint: letter.codePointAt(0)!,
    attrs: letter === "p" ? Attr.Miss : Attr.Normal,
  }));
  const nodes = renderChars(
    { ...textDisplaySettings, language: Language.DE },
    chars,
    true,
  );
  deepEqual(
    nodes.map((node) => {
      if (
        !isValidElement<{
          "children": string;
          "data-sound-ink"?: string;
          "style": { color: string };
        }>(node)
      )
        throw new Error("Expected span");
      const { children, "data-sound-ink": ink, style } = node.props;
      return [children, ink, style.color];
    }),
    [
      ["Sch", "held", "var(--textinput__color)"],
      ["ä", "open", "var(--textinput__color)"],
      ["m", "held", "var(--textinput__color)"],
      ["p", "tap", "var(--textinput--miss__color)"],
      ["!", undefined, "var(--textinput__color)"],
    ],
  );
});

test("render empty chars", () => {
  deepEqual(renderChars(textDisplaySettings, []), []);
});

test("render simple chars", () => {
  deepEqual(
    renderChars(textDisplaySettings, [
      { codePoint: /* "a" */ 0x0061, attrs: Attr.Hit },
      { codePoint: /* "b" */ 0x0062, attrs: Attr.Miss },
      { codePoint: /* "c" */ 0x0063, attrs: Attr.Hit },
      { codePoint: /* " " */ 0x0020, attrs: Attr.Hit },
      { codePoint: /* "x" */ 0x0078, attrs: Attr.Cursor },
      { codePoint: /* "y" */ 0x0079, attrs: Attr.Normal },
      { codePoint: /* "z" */ 0x007a, attrs: Attr.Normal },
    ]),
    [
      <span key={0} className="ink" style={hitStyle}>
        a
      </span>,
      <span
        key={1}
        className="ink"
        style={{ color: "var(--textinput--miss__color)" }}
      >
        b
      </span>,
      <span key={2} className="ink" style={hitStyle}>
        c
      </span>,
      <span key={3} className="ink" style={hitStyle}>
        {"\uE000"}
      </span>,
      <span
        key={4}
        className="cursor"
        style={{ color: "var(--textinput__color)" }}
      >
        x
      </span>,
      <span
        key={5}
        className="guide"
        style={{ color: "var(--textinput__color)" }}
      >
        yz
      </span>,
    ],
  );
});

test("render styled chars", () => {
  deepEqual(
    renderChars(textDisplaySettings, [
      { codePoint: /* "a" */ 0x0061, attrs: Attr.Hit, cls: "keyword" },
      { codePoint: /* "b" */ 0x0062, attrs: Attr.Miss, cls: "keyword" },
      { codePoint: /* "c" */ 0x0063, attrs: Attr.Hit, cls: "keyword" },
      { codePoint: /* " " */ 0x0020, attrs: Attr.Hit, cls: "keyword" },
      { codePoint: /* "x" */ 0x0078, attrs: Attr.Cursor, cls: "keyword" },
      { codePoint: /* "y" */ 0x0079, attrs: Attr.Normal, cls: "keyword" },
      { codePoint: /* "z" */ 0x007a, attrs: Attr.Normal, cls: "keyword" },
    ]),
    [
      <span key={0} className="ink" style={hitStyle}>
        a
      </span>,
      <span
        key={1}
        className="ink"
        style={{ color: "var(--textinput--miss__color)" }}
      >
        b
      </span>,
      <span key={2} className="ink" style={hitStyle}>
        c
      </span>,
      <span key={3} className="ink" style={hitStyle}>
        {"\uE000"}
      </span>,
      <span
        key={4}
        className="cursor"
        style={{ color: "var(--syntax-keyword)" }}
      >
        x
      </span>,
      <span
        key={5}
        className="guide"
        style={{ color: "var(--syntax-keyword)" }}
      >
        yz
      </span>,
    ],
  );
});

test("render special chars", () => {
  deepEqual(
    renderChars(textDisplaySettings, [
      { codePoint: 0x0000, attrs: Attr.Normal },
      { codePoint: 0x0009, attrs: Attr.Normal },
      { codePoint: 0x000a, attrs: Attr.Normal },
      { codePoint: 0x0020, attrs: Attr.Normal },
    ]),
    [
      <span
        key={0}
        className="guide"
        style={{ color: "var(--textinput--special__color)" }}
      >
        U+0000
      </span>,
      <span
        key={1}
        className="guide"
        style={{ color: "var(--textinput--special__color)" }}
      >
        {"\uE002"}
      </span>,
      <span
        key={2}
        className="guide"
        style={{ color: "var(--textinput--special__color)" }}
      >
        {"\uE003"}
      </span>,
      <span
        key={3}
        className="guide"
        style={{ color: "var(--textinput--special__color)" }}
      >
        {"\uE000"}
      </span>,
    ],
  );
});
