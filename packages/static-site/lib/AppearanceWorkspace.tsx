import { parseColor } from "@keybr/color";
import { Settings, SettingsContext, useSettings } from "@keybr/settings";
import { textDisplayProps } from "@keybr/textinput";
import {
  applyTheme,
  clearTheme,
  CustomTheme,
  images,
  readTheme,
  storeTheme,
  themeProps,
  themePropsMap,
  useTheme,
} from "@keybr/themes";
import { ErrorAlert } from "@keybr/widget";
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  TypewriterFontDialog,
  TypingFontContext,
  useTypingFont,
} from "./FontMenu.tsx";
import {
  isTypewriter,
  preset,
  readWorkspace,
  themeValues,
  withTheme,
  type Workspace,
  workspaceKey,
} from "./theme-presets.ts";

type Controls = {
  workspace: Workspace;
  palette: CustomTheme | null;
  select: (id: string) => void;
  customize: () => void;
  editPalette: (value: CustomTheme) => void;
};
const Context = createContext<Controls | null>(null);
export function useAppearance() {
  const value = useContext(Context);
  if (!value) throw new Error("Missing appearance workspace");
  return value;
}
function currentPalette(base: string) {
  const css = getComputedStyle(document.documentElement);
  let theme = new CustomTheme();
  for (const prop of themeProps) {
    const raw = css.getPropertyValue(prop).trim();
    if (raw && themePropsMap[prop].type === "color")
      theme = theme.set(prop, parseColor(raw));
  }
  const paper = isTypewriter(base) ? "typewriter" : base;
  return paper === "handwriting" || paper === "music" || paper === "typewriter"
    ? theme.set("--background-image", images[paper])
    : theme;
}
export function AppearanceWorkspace({ children }: { children: ReactNode }) {
  const fonts = useTypingFont();
  const [askFont, setAskFont] = useState(false);
  const { settings, updateSettings } = useSettings();
  const { color, switchColor, refresh } = useTheme();
  const remote = fonts.selectedId.startsWith("remote:")
    ? fonts.selectedId.slice(7)
    : null;
  const [saved] = useState(readWorkspace);
  const [workspace, setWorkspace] = useState<Workspace>(() => {
    if (saved) return saved;
    const values = themeValues(settings);
    const custom =
      color === "custom" ||
      remote != null ||
      JSON.stringify(values) !== JSON.stringify(themeValues(preset(color)));
    return { custom, draft: custom ? { base: color, values, remote } : null };
  });
  const [palette, setPalette] = useState<CustomTheme | null>(() =>
    !saved && workspace.custom && color !== "custom"
      ? currentPalette(color)
      : null,
  );
  const write = useRef(Promise.resolve());
  useEffect(() => {
    if (!workspace.custom) {
      clearTheme();
      return;
    }
    if (palette) {
      applyTheme(palette);
      if (!palette.get("--background-image"))
        document.documentElement.style.setProperty(
          "--background-image",
          "none",
        );
      return;
    }
    let mounted = true;
    readTheme()
      .then(({ theme, error }) => {
        if (mounted) {
          if (error) ErrorAlert.report(error);
          const base = currentPalette(color);
          setPalette(base.delete("--background-image").merge(theme));
        }
      })
      .catch(ErrorAlert.report);
    return () => {
      mounted = false;
    };
  }, [workspace.custom, palette, color]);
  function save(next: Workspace) {
    localStorage.setItem(workspaceKey, JSON.stringify(next));
    setWorkspace(next);
  }
  function editPalette(value: CustomTheme) {
    setPalette(value);
    write.current = write.current
      .then(async () => {
        const { error } = await storeTheme(value);
        if (error) throw error;
      })
      .catch((err) => {
        ErrorAlert.report(err);
      });
    refresh();
  }
  function capture(next: Settings, family: string | null, force = false) {
    const values = themeValues(next);
    if (
      !force &&
      family === remote &&
      JSON.stringify(themeValues(settings)) === JSON.stringify(values)
    )
      return;
    if (!workspace.custom) editPalette(currentPalette(color));
    save({
      ...workspace,
      custom: true,
      draft: {
        base: workspace.custom ? workspace.draft!.base : color,
        values,
        remote: family,
      },
    });
  }
  function select(id: string) {
    if (id === "custom" && !workspace.draft) {
      capture(settings, remote, true);
      return;
    }
    const draft = workspace.draft;
    const custom = id === "custom";
    const next = withTheme(
      settings,
      custom ? new Settings(draft!.values) : preset(id),
    );
    const typewriter = isTypewriter(id) && fonts.remoteAvailable;
    const family = custom ? draft?.remote : typewriter ? "Special Elite" : null;
    fonts.replaceSelection(
      fonts.consent && family
        ? { family, baseFontId: next.get(textDisplayProps.font).id }
        : null,
    );
    setAskFont(
      typewriter && !fonts.consent && !workspace.useLocalTypewriterFont,
    );
    switchColor(custom ? draft!.base : id);
    updateSettings(next);
    save({ ...workspace, custom, draft });
  }
  return (
    <Context.Provider
      value={{
        workspace,
        palette,
        select,
        customize: () => capture(settings, remote, true),
        editPalette,
      }}
    >
      <SettingsContext.Provider
        value={{
          settings,
          updateSettings: (next) => {
            capture(next, remote);
            updateSettings(next);
          },
        }}
      >
        <TypingFontContext.Provider
          value={{
            ...fonts,
            selectBuiltin: (id, base = settings) => {
              capture(
                base.set(textDisplayProps.font, fonts.fonts.get(id)),
                null,
              );
              fonts.selectBuiltin(id, base);
            },
            selectRemote: (family) => {
              capture(settings, family);
              fonts.selectRemote(family);
            },
            withdraw: () => {
              if (workspace.draft?.remote)
                save({
                  ...workspace,
                  draft: { ...workspace.draft, remote: null },
                });
              fonts.withdraw();
            },
          }}
        >
          {children}
          {askFont && (
            <TypewriterFontDialog
              onAllow={() => {
                fonts.allow();
                fonts.selectRemote("Special Elite");
                setAskFont(false);
              }}
              onLocal={() => {
                save({ ...workspace, useLocalTypewriterFont: true });
                setAskFont(false);
              }}
            />
          )}
        </TypingFontContext.Provider>
      </SettingsContext.Provider>
    </Context.Provider>
  );
}
