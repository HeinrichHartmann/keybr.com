import { type TextDisplaySettings } from "@keybr/textinput";
import { type ReactNode, useLayoutEffect, useRef } from "react";
import { specialChar } from "./chars.tsx";
import * as styles from "./PoemPage.module.less";
import * as lines from "./TextLines.module.less";
import { type TextLineSize } from "./TextLines.tsx";
import { fitVersePage } from "./verse-fit.ts";

export function PoemPage({
  stanzas,
  current,
  showCapitals = false,
  wrap,
  settings,
  size,
  children,
}: {
  stanzas: readonly string[];
  current: string;
  showCapitals?: boolean;
  wrap: boolean;
  settings: TextDisplaySettings;
  size?: TextLineSize;
  children: ReactNode;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const ruler = useRef<HTMLSpanElement>(null);
  const sample = size || wrap ? current : stanzas;
  useLayoutEffect(() => {
    const box = viewport.current!;
    const target = page.current!;
    const probe = ruler.current!;
    const canvas = document.createElement("canvas").getContext("2d")!;
    const measure = () => {
      if (!box.clientWidth || !box.clientHeight) return;
      const style = getComputedStyle(probe);
      canvas.font = `${style.fontStyle} ${style.fontWeight} 64px ${style.fontFamily}`;
      canvas.fontKerning = "none";
      const cache = new Map<string, number>();
      const width = (word: string) => {
        let value = cache.get(word);
        if (value == null) {
          value =
            canvas.measureText(
              showCapitals ? settings.language.upperCase(word) : word,
            ).width / 64;
          cache.set(word, value);
        }
        return value;
      };
      const space = specialChar(settings.whitespaceStyle, 32);
      const marker =
        width(space) +
        (space === "\u00a0" && style.wordSpacing !== "normal"
          ? parseFloat(style.wordSpacing) / parseFloat(style.fontSize)
          : 0);
      const verses = (typeof sample === "string" ? [sample] : sample).map(
        (text) =>
          text
            .split("\n")
            .map((line, i, rows) =>
              line
                .split(" ")
                .map(
                  (word, j, words) =>
                    width(word) +
                    (j < words.length - 1 || i < rows.length - 1 ? marker : 0),
                ),
            ),
      );
      const fit = fitVersePage(
        verses,
        wrap,
        box.clientWidth,
        box.clientHeight,
        parseFloat(style.fontSize),
        parseFloat(style.lineHeight) / parseFloat(style.fontSize),
        (parseFloat(style.paddingInlineStart) +
          parseFloat(style.paddingInlineEnd)) /
          parseFloat(style.fontSize),
      );
      target.style.fontSize = `${fit.size}px`;
      target.style.inlineSize = `${fit.width}px`;
      target.style.minBlockSize = `${fit.height}px`;
    };
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    observer.observe(probe);
    document.fonts.addEventListener("loadingdone", measure);
    measure();
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener("loadingdone", measure);
    };
  }, [
    sample,
    showCapitals,
    settings.language,
    wrap,
    size,
    settings.font,
    settings.boldInk,
    settings.whitespaceStyle,
  ]);
  return (
    <div className={styles.container}>
      <div ref={viewport} className={styles.viewport}>
        <span
          aria-hidden="true"
          ref={ruler}
          className={`${styles.ruler} ${lines.root} ${settings.boldInk ? lines.boldInk : ""} ${size ? lines[`size_${size}`] : wrap ? styles.autoProse : styles.autoVerse}`}
          style={{
            ...settings.font.cssProperties,
            ...(settings.boldInk && { fontWeight: 700 }),
          }}
        >
          M
        </span>
        <div ref={page} className={styles.page} data-poem-page="">
          {children}
        </div>
      </div>
    </div>
  );
}
