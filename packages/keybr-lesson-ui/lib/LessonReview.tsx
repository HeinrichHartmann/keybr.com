import { useIntlNumbers } from "@keybr/intl";
import {
  comparableLessons,
  type Result,
  useRecentPractice,
} from "@keybr/result";
import { useState } from "react";
import { useIntl } from "react-intl";
import { useFormatter } from "./format.ts";
import * as styles from "./LessonReview.module.less";

export function LessonReview({
  layout,
  mode,
  detailed = false,
  persistent = false,
  fallback,
}: {
  layout?: string;
  mode?: string;
  detailed?: boolean;
  persistent?: boolean;
  fallback?: Result;
}) {
  const recent = useRecentPractice();
  const { locale } = useIntl();
  const de = locale.startsWith("de");
  const { formatPercents } = useIntlNumbers();
  const { formatSpeed } = useFormatter();
  const [metric, setMetric] = useState<"accuracy" | "speed">("accuracy");
  const history = recent?.history ?? [];
  const tracked = history.findLast(
    (s) => (!layout || s.layout === layout) && (!mode || s.mode === mode),
  );
  const sample =
    tracked && (!fallback || tracked.timeStamp >= fallback.timeStamp)
      ? tracked
      : undefined;
  const last = sample ?? fallback;
  if (
    !last ||
    (!detailed &&
      !persistent &&
      (!recent?.showLast || sample !== history.at(-1)))
  )
    return null;
  const previous = sample ? comparableLessons(history, sample) : [];
  const accuracy = (n: number) => formatPercents(n, 1);
  const speed = (n: number | null) => (n == null ? "–" : formatSpeed(n));
  const title = de ? "Letzte Lektion" : "Last lesson";
  const acc = de ? "Genauigkeit" : "Accuracy";
  const spd = de ? "Tempo" : "Speed";
  const retries =
    sample &&
    [
      sample.wordRetries > 0 &&
        (de
          ? `Wortwiederholungen: ${sample.wordRetries}`
          : `${sample.wordRetries} word ${sample.wordRetries === 1 ? "retry" : "retries"}`),
      sample.lessonRetries > 0 &&
        (de
          ? `Lektionswiederholungen: ${sample.lessonRetries}`
          : `${sample.lessonRetries} lesson ${sample.lessonRetries === 1 ? "retry" : "retries"}`),
    ]
      .filter(Boolean)
      .join(" · ");
  if (!detailed)
    return (
      <div className={styles.inline}>
        <span role="status">
          <strong>{title}:</strong> {accuracy(last.accuracy)}{" "}
          {de ? acc : "accuracy"} · {speed(last.speed)}
          {retries && ` · ${retries}`}
        </span>
        {(!persistent || previous.length > 0) && (
          <details className={styles.disclosure}>
            <summary>{de ? "Fortschritt ansehen" : "View progress"}</summary>
            <LessonReview layout={layout} mode={mode} detailed={true} />
          </details>
        )}
      </div>
    );
  const speeds = previous.flatMap((s) => (s.speed == null ? [] : [s.speed]));
  const mean = (values: number[]) =>
    values.reduce((a, b) => a + b, 0) / values.length;
  const series = [...previous, last].map((s) => s[metric]);
  const scale =
    metric === "accuracy" ? 1 : Math.max(1, ...series.map((n) => n ?? 0));
  return (
    <section className={styles.card} aria-label={title}>
      <h2>{title}</h2>
      <table>
        <thead>
          <tr>
            <td />
            <th scope="col">{title}</th>
            {previous.length > 0 && (
              <th scope="col">
                {de
                  ? `Ø vorherige (${previous.length})`
                  : `Previous average (${previous.length})`}
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">{acc}</th>
            <td>{accuracy(last.accuracy)}</td>
            {previous.length > 0 && (
              <td>{accuracy(mean(previous.map((s) => s.accuracy)))}</td>
            )}
          </tr>
          <tr>
            <th scope="row">{spd}</th>
            <td>{speed(last.speed)}</td>
            {previous.length > 0 && (
              <td>{speed(speeds.length ? mean(speeds) : null)}</td>
            )}
          </tr>
        </tbody>
      </table>
      {retries && <p>{retries}</p>}
      {previous.length > 0 && (
        <>
          <div className={styles.selector}>
            <span>
              {de
                ? "Verlauf ähnlicher Lektionen"
                : "Similar lessons, oldest first"}
            </span>
            {(["accuracy", "speed"] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={metric === m}
                onClick={() => setMetric(m)}
              >
                {m === "accuracy" ? acc : spd}
              </button>
            ))}
          </div>
          <ol
            className={styles.chart}
            aria-label={metric === "accuracy" ? acc : spd}
          >
            {series.map((n, i) => {
              const value =
                metric === "accuracy" && n != null ? accuracy(n) : speed(n);
              return (
                <li key={i} title={value} aria-label={`${i + 1}: ${value}`}>
                  <span style={{ height: `${((n ?? 0) / scale) * 100}%` }} />
                </li>
              );
            })}
          </ol>
        </>
      )}
    </section>
  );
}
