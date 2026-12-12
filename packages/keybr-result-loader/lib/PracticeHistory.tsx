import { usePageData } from "@keybr/pages-shared";
import { RecentPracticeProvider } from "@keybr/result";
import { type ReactNode } from "react";

export function PracticeHistory({ children }: { children: ReactNode }) {
  const { publicUser } = usePageData();
  return (
    <RecentPracticeProvider key={publicUser.id} userId={publicUser.id}>
      {children}
    </RecentPracticeProvider>
  );
}
