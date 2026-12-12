import { AppearanceToolContext, LoadingProgress } from "@keybr/pages-shared";
import { booleanProp, Preferences } from "@keybr/settings";
import { COLORS, useTheme } from "@keybr/themes";
import {
  type Focusable,
  HotkeysEnabledContext,
  Icon,
  IconButton,
  PortalContainer,
  Toaster,
} from "@keybr/widget";
import { mdiEyeOutline, mdiPaletteOutline } from "@mdi/js";
import {
  lazy,
  type ReactNode,
  Suspense,
  useEffect,
  useRef,
  useState,
} from "react";
import { useIntl } from "react-intl";
import { useLocation, useNavigate } from "react-router";
import {
  AppearanceNav,
  appearanceSection,
  type Section,
} from "./AppearanceNav.tsx";
import { AppearanceWorkspace, useAppearance } from "./AppearanceWorkspace.tsx";
import * as styles from "./AppShell.module.less";
import { type BuildInfo } from "./build-info.ts";
import { KeyboardHelp } from "./KeyboardHelp.tsx";
import { NavMenu } from "./NavMenu.tsx";

const AppearancePage = lazy(() => import("./AppearancePage.tsx"));
const handsFreeProp = booleanProp("prefs.practice.handsFree", true);

function ThemePicker() {
  const { color } = useTheme();
  const { workspace, select } = useAppearance();
  const de = useIntl().locale.startsWith("de");
  return (
    <select
      className={styles.themePicker}
      aria-label={de ? "Design" : "Theme"}
      title={de ? "Ein Farbdesign auswählen." : "Choose a color theme."}
      value={workspace.custom ? "custom" : color}
      onChange={(event) => select(event.currentTarget.value)}
    >
      {[...COLORS].map(({ id, name }) => (
        <option key={id} value={id}>
          {id === "custom"
            ? de
              ? "Eigenes Design"
              : "Custom"
            : id === "music" && de
              ? "Musik"
              : name}
        </option>
      ))}
    </select>
  );
}

/**
 * Mounted once around the routes: the persistent navigation, the main
 * landmark that holds the active screen, and the shared overlay hosts.
 */
export function AppShell({
  children,
  buildInfo,
}: {
  readonly children: ReactNode;
  readonly buildInfo?: BuildInfo;
}) {
  const { pathname, search, hash, state } = useLocation();
  const navigate = useNavigate();
  const section = appearanceSection(state?.appearance);
  const tool = useRef<Focusable>(null);
  const [handsFree, setHandsFree] = useState(() =>
    Preferences.get(handsFreeProp),
  );
  const [faded, setFaded] = useState(false);
  const wasOpen = useRef(false);
  const de = useIntl().locale.startsWith("de");
  const label = de ? "Darstellung" : "Appearance";
  const handsFreeLabel = de ? "Beim Tippen ausblenden" : "Hands-free mode";
  function show(next: Section) {
    void navigate(
      { pathname, search, hash },
      { state: { ...state, appearance: next }, replace: section != null },
    );
  }
  useEffect(() => {
    if (wasOpen.current && !section) tool.current?.focus();
    wasOpen.current = section != null;
  }, [section]);
  return (
    <div
      className={styles.body}
      data-fullscreen-target=""
      data-faded={handsFree && faded && !section ? "" : undefined}
      onInputCapture={
        handsFree && !faded
          ? (event) => {
              if (
                event.target instanceof HTMLTextAreaElement &&
                event.target.closest("[data-practice-passage]")
              )
                setFaded(true);
            }
          : undefined
      }
      onPointerMove={faded ? () => setFaded(false) : undefined}
      onPointerDownCapture={faded ? () => setFaded(false) : undefined}
      onBlurCapture={faded ? () => setFaded(false) : undefined}
      onKeyDown={(event) => {
        if (faded && (event.key === "Escape" || event.key === "Tab"))
          setFaded(false);
        if (section && event.key === "Escape" && !event.defaultPrevented) {
          event.preventDefault();
          void navigate(-1);
        }
      }}
    >
      <nav className={styles.nav} aria-label={section ? label : undefined}>
        {section ? (
          <AppearanceNav section={section} show={show} />
        ) : (
          <NavMenu buildInfo={buildInfo} />
        )}
      </nav>
      <main className={styles.main}>
        <AppearanceWorkspace>
          <div hidden={section != null}>
            <HotkeysEnabledContext.Provider value={!section}>
              <AppearanceToolContext.Provider
                value={{
                  handsFree: (
                    <IconButton
                      title={
                        de
                          ? "Navigation und Werkzeuge beim Tippen ausblenden."
                          : "Hide navigation and toolbar controls while typing."
                      }
                      aria-label={handsFreeLabel}
                      aria-pressed={handsFree}
                      icon={<Icon shape={mdiEyeOutline} />}
                      onClick={() => {
                        Preferences.set(handsFreeProp, !handsFree);
                        setHandsFree(!handsFree);
                        setFaded(false);
                      }}
                    />
                  ),
                  picker: <ThemePicker />,
                  settings: (
                    <IconButton
                      ref={tool}
                      title={
                        de
                          ? "Darstellung anpassen."
                          : "Open appearance settings."
                      }
                      aria-label={label}
                      icon={<Icon shape={mdiPaletteOutline} />}
                      onClick={() => show("themes")}
                    />
                  ),
                }}
              >
                {children}
              </AppearanceToolContext.Provider>
            </HotkeysEnabledContext.Provider>
          </div>
          {section && (
            <Suspense fallback={<LoadingProgress />}>
              <AppearancePage
                title={label}
                section={section}
                show={show}
                close={() => void navigate(-1)}
              />
            </Suspense>
          )}
        </AppearanceWorkspace>
      </main>
      <div className={styles.overlays}>
        <PortalContainer />
        <Toaster />
      </div>
      <KeyboardHelp typingTest={!section && pathname === "/typing-test"} />
    </div>
  );
}
