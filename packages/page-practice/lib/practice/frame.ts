// Fork addition (not in upstream), see docs/fork.md.
import { type ReadingPosition } from "@keybr/lesson";
import { createContext, type ReactNode } from "react";

/**
 * Screen frame regions supplied by the host of the practice page. The title
 * identifies the active material, the context is shown with it (for example a
 * breadcrumb), the toolbar elements follow the visibility and appearance controls, and the
 * status precedes the practice indicators in the bottom bar.
 */
export type PracticeFrame = {
  readonly title?: ReactNode;
  readonly titleActions?: ReactNode;
  readonly context?: ReactNode;
  readonly toolbar?: ReactNode;
  readonly fontPicker?: ReactNode;
  /** Hosts that paginate their own passages supply null at the beginning. */
  readonly previousPassage?: (() => void) | null;
  readonly readingParagraph?: string;
  readonly readingPosition?: ReadingPosition;
  /** Jump to the first passage of a one-based chapter. */
  readonly jumpToChapter?: (chapter: number) => void;
  readonly status?: ReactNode;
};

export const PracticeFrameContext = createContext<PracticeFrame>({});
