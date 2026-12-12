import { Preferences } from "@keybr/settings";
import {
  createContext,
  type ReactNode,
  useContext,
  useMemo,
  useState,
} from "react";

export type PracticeSample = {
  readonly timeStamp: number;
  readonly layout: string;
  readonly mode: string;
  readonly rules: string | null;
  readonly accuracy: number;
  readonly speed: number | null;
  readonly wordRetries: number;
  readonly lessonRetries: number;
};

function isSample(value: unknown): value is PracticeSample {
  if (!value || typeof value !== "object") return false;
  const v: Record<string, unknown> = { ...value };
  return (
    typeof v.timeStamp === "number" &&
    typeof v.layout === "string" &&
    typeof v.mode === "string" &&
    "rules" in v &&
    (v.rules == null || typeof v.rules === "string") &&
    typeof v.accuracy === "number" &&
    v.accuracy >= 0 &&
    v.accuracy <= 1 &&
    "speed" in v &&
    (v.speed == null || (typeof v.speed === "number" && v.speed > 0)) &&
    typeof v.wordRetries === "number" &&
    v.wordRetries >= 0 &&
    typeof v.lessonRetries === "number" &&
    v.lessonRetries >= 0
  );
}

export function comparableLessons(
  history: readonly PracticeSample[],
  latest: PracticeSample,
) {
  const index = history.lastIndexOf(latest);
  return latest.rules == null || index < 0
    ? []
    : history
        .slice(0, index)
        .filter(
          (s) =>
            s.layout === latest.layout &&
            s.mode === latest.mode &&
            s.rules === latest.rules,
        )
        .slice(-10);
}

const RecentContext = createContext<{
  history: readonly PracticeSample[];
  showLast: boolean;
  record: (sample: PracticeSample) => void;
  dismiss: () => void;
  clear: () => void;
} | null>(null);

export const useRecentPractice = () => useContext(RecentContext);

function withStorage<T>(action: () => T, fallback: T): T {
  try {
    return action();
  } catch (error) {
    if (
      !(error instanceof DOMException) ||
      !["SecurityError", "QuotaExceededError"].includes(error.name)
    )
      throw error;
    console.warn(
      "Recent practice history could not access browser storage.",
      error,
    );
    return fallback;
  }
}

export function RecentPracticeProvider({
  userId,
  children,
}: {
  userId: string | null;
  children: ReactNode;
}) {
  const prop = useMemo(
    () => ({
      key: `practice.recent.v1:${userId ?? "local"}`,
      defaultValue: [] as PracticeSample[],
      fromJson: (value: unknown): PracticeSample[] =>
        Array.isArray(value) ? value.filter(isSample).slice(-200) : [],
      toJson: (value: PracticeSample[]) => value,
    }),
    [userId],
  );
  const [history, setHistory] = useState(() =>
    withStorage(() => Preferences.get(prop), []),
  );
  const [showLast, setShowLast] = useState(false);
  return (
    <RecentContext.Provider
      value={{
        history,
        showLast,
        record(sample) {
          const next = [...history.slice(-199), sample];
          withStorage(() => Preferences.set(prop, next), undefined);
          setHistory(next);
          setShowLast(true);
        },
        dismiss() {
          setShowLast(false);
        },
        clear() {
          withStorage(() => Preferences.set(prop, []), undefined);
          setHistory([]);
          setShowLast(false);
        },
      }}
    >
      {children}
    </RecentContext.Provider>
  );
}
