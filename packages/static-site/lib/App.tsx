import { ErrorHandler } from "@keybr/debug";
import { PreferredLocaleContext } from "@keybr/intl";
import { LessonType } from "@keybr/lesson";
import {
  LoadingProgress,
  type PageData,
  PageDataContext,
  type PageInfo,
  Pages,
  Root,
} from "@keybr/pages-shared";
import { PracticeHistory } from "@keybr/result-loader";
import { SettingsLoader } from "@keybr/settings-loader";
import {
  lazy,
  type ReactNode,
  Suspense,
  useEffect,
  useMemo,
  useState,
} from "react";
import { createRoot } from "react-dom/client";
import { HashRouter, Navigate, Route, Routes } from "react-router";
import { AppShell } from "./AppShell.tsx";
import { type BuildInfo } from "./build-info.ts";
import { CustomTextPage } from "./CustomTextPage.tsx";
import { FirstVisitLanguage } from "./LanguageSwitch.tsx";
import { LibraryBrowser } from "./LibraryBrowser.tsx";
import {
  applyLocaleAttributes,
  createPageData,
  initialLocale,
  setupIds,
  storeLocale,
} from "./locale.ts";
import { LocaleControlContext } from "./LocaleContext.tsx";
import { lazyPages, type PageComponents } from "./pages/index.ts";
import { PracticeContent } from "./PracticeContent.tsx";
import { Title } from "./Title.tsx";
import { IntlLoader } from "./upstream/IntlLoader.tsx";
import { ThemeProvider } from "./upstream/ThemeProvider.tsx";

const PreferencesPage = lazy(() => import("./PreferencesPage.tsx"));

export function App({
  pages = lazyPages,
  buildInfo,
  initial = () => initialLocale(safeLocalStorage(), navigator.languages),
}: {
  readonly pages?: PageComponents;
  readonly buildInfo?: BuildInfo;
  readonly initial?: () => string;
}) {
  const [locale, setLocale] = useState(initial);
  const pageData = useMemo(() => createPageData(locale), [locale]);
  // Loaders below the intl loader keep their data when only the UI locale
  // changes, so this object is created once.
  const [stablePageData] = useState<PageData>(() => createPageData(locale));
  const control = useMemo(
    () => ({
      available: setupIds,
      setLocale: (id: string) => {
        storeLocale(safeLocalStorage(), id);
        setLocale(id);
      },
    }),
    [],
  );
  useEffect(() => {
    applyLocaleAttributes(document.documentElement, locale);
  }, [locale]);
  return (
    <PageDataContext.Provider value={pageData}>
      <PreferredLocaleContext.Provider value={locale}>
        <LocaleControlContext.Provider value={control}>
          <ErrorHandler>
            <IntlLoader>
              <PageDataContext.Provider value={stablePageData}>
                <SettingsLoader>
                  <ThemeProvider>
                    <FirstVisitLanguage />
                    <PageDataContext.Provider value={pageData}>
                      <PracticeHistory>
                        <PageRoutes
                          pages={pages}
                          buildInfo={buildInfo}
                          stablePageData={stablePageData}
                        />
                      </PracticeHistory>
                    </PageDataContext.Provider>
                  </ThemeProvider>
                </SettingsLoader>
              </PageDataContext.Provider>
            </IntlLoader>
          </ErrorHandler>
        </LocaleControlContext.Provider>
      </PreferredLocaleContext.Provider>
    </PageDataContext.Provider>
  );
}

function safeLocalStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function PageRoutes({
  pages,
  buildInfo,
  stablePageData,
}: {
  readonly pages: PageComponents;
  readonly buildInfo?: BuildInfo;
  readonly stablePageData: PageData;
}) {
  const route = (page: PageInfo, content: ReactNode) => (
    <>
      <Title page={page} />
      <PageDataContext.Provider value={stablePageData}>
        <Suspense fallback={<LoadingProgress />}>{content}</Suspense>
      </PageDataContext.Provider>
    </>
  );
  const practice = (mode?: LessonType) =>
    route(
      Pages.practice,
      <PracticeContent mode={mode} practice={pages.practice} />,
    );
  return (
    <HashRouter>
      <AppShell buildInfo={buildInfo}>
        <Routes>
          <Route
            path="/preferences"
            element={
              <Suspense fallback={<LoadingProgress />}>
                <PreferencesPage />
              </Suspense>
            }
          />
          <Route index={true} path={Pages.practice.path} element={practice()} />
          <Route path="/guided" element={practice(LessonType.GUIDED)} />
          <Route path="/words" element={practice(LessonType.WORDLIST)} />
          <Route
            path="/custom"
            element={route(
              {
                ...Pages.practice,
                title: { id: "t_Custom_text", defaultMessage: "Custom text" },
              },
              <CustomTextPage practice={pages.customPractice} />,
            )}
          />
          <Route path="/books" element={practice(LessonType.BOOKS)} />
          <Route
            path="/books/pick/poetry/goethe"
            element={<Navigate to="/books/pick/poetry" replace={true} />}
          />
          <Route
            path="/books/pick/*"
            element={route(Pages.practice, <LibraryBrowser />)}
          />
          <Route
            path={Pages.profile.path}
            element={route(Pages.profile, <pages.profile />)}
          />
          <Route
            path={Pages.typingTest.path}
            element={route(Pages.typingTest, <pages.typingTest />)}
          />
          <Route
            path={Pages.help.path}
            element={route(Pages.help, <pages.help />)}
          />
          <Route
            path={Pages.layouts.path}
            element={route(Pages.layouts, <pages.layouts />)}
          />
          <Route
            path="*"
            element={<Navigate to={Pages.practice.path} replace={true} />}
          />
        </Routes>
      </AppShell>
    </HashRouter>
  );
}

export function main(): void {
  createRoot(rootElement()).render(<App />);
}

/**
 * The static `index.html` has no server-rendered root element, so the app
 * creates it. The id is a css-module generated name, which is only known to
 * the bundle.
 */
function rootElement(): Element {
  let element = document.querySelector(Root.selector);
  if (element == null) {
    element = document.createElement("div");
    element.id = Root.selector.substring(1);
    document.body.append(element);
  }
  return element;
}
