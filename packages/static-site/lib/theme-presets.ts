import { keyboardProps } from "@keybr/keyboard";
import { type AnyProp, Settings } from "@keybr/settings";
import {
  CaretMovementStyle,
  CaretShapeStyle,
  Font,
  Impression,
  textDisplayProps,
  WhitespaceStyle,
} from "@keybr/textinput";
import { PlaySounds, soundProps, SoundTheme } from "@keybr/textinput-sounds";
import { COLORS } from "@keybr/themes";

const designs: Record<string, [string, SoundTheme, number?]> = {
  "light": ["system-ui", SoundTheme.DEFAULT, 600],
  "code-light": ["Share Tech", SoundTheme.MECHANICAL1],
  "terminal-8bit": ["VT323", SoundTheme.MECHANICAL2],
  "typewriter": ["Courier Prime", SoundTheme.TYPEWRITER2],
  "handwriting": ["Parisienne", SoundTheme.DEFAULT],
  "gothic": ["Fondamento", SoundTheme.DEFAULT],
  "modern-classic": ["Merriweather", SoundTheme.MECHANICAL2],
  "music": ["Playpen Sans", SoundTheme.MUSIC],
};
export const themeFields = [
  ...Object.values(textDisplayProps),
  keyboardProps.colors,
  keyboardProps.pointers,
  soundProps.soundTheme,
  soundProps.playSounds,
];
export function isTypewriter(id: string) {
  return id === "typewriter" || id === "typewriter-dark";
}
const pairedDesigns: ReadonlyMap<string, string> = new Map([
  ["system", "light"],
  ["dark", "light"],
  ["code-dark", "code-light"],
  ["terminal-8bit-light", "terminal-8bit"],
  ["typewriter-dark", "typewriter"],
  ["gothic-light", "gothic"],
  ["modern-classic-light", "modern-classic"],
]);
export function preset(color: string) {
  const id = pairedDesigns.get(color) ?? color;
  const [family, sound, weight = 400] = designs[id];
  return new Settings()
    .set(textDisplayProps.font, Font.ALL.get(`${family}-${weight}-normal`))
    .set(textDisplayProps.boldInk, false)
    .set(textDisplayProps.impression, Impression.Off)
    .set(
      textDisplayProps.whitespaceStyle,
      [
        "handwriting",
        "gothic",
        "music",
        "typewriter",
        "terminal-8bit",
      ].includes(id)
        ? WhitespaceStyle.Space
        : WhitespaceStyle.Bullet,
    )
    .set(
      textDisplayProps.caretMovementStyle,
      [
        "light",
        "code-light",
        "terminal-8bit",
        "modern-classic",
        "handwriting",
        "gothic",
      ].includes(id)
        ? CaretMovementStyle.Jumping
        : CaretMovementStyle.Smooth,
    )
    .set(
      textDisplayProps.caretShapeStyle,
      id === "terminal-8bit" || color === "modern-classic-light"
        ? CaretShapeStyle.Block
        : id === "modern-classic"
          ? CaretShapeStyle.Box
          : id === "light"
            ? CaretShapeStyle.Line
            : CaretShapeStyle.Underline,
    )
    .set(soundProps.soundTheme, sound)
    .set(
      soundProps.playSounds,
      id === "handwriting" ? PlaySounds.None : PlaySounds.KeysOnly,
    );
}
export function themeValues(settings: Settings) {
  const entry = (prop: AnyProp<unknown>) => [
    prop.key,
    prop.toJson(settings.get(prop)),
  ];
  return Object.fromEntries(themeFields.map(entry));
}
export function withTheme(settings: Settings, values: Settings) {
  return new Settings({ ...settings.toJSON(), ...themeValues(values) });
}
export type Draft = {
  base: string;
  values: Record<string, unknown>;
  remote: string | null;
};
export type Workspace = {
  custom: boolean;
  draft: Draft | null;
  useLocalTypewriterFont?: boolean;
};
export const workspaceKey = "static-site.appearance.workspace";
export function readWorkspace(): Workspace | null {
  const raw = localStorage.getItem(workspaceKey);
  if (!raw) return null;
  const value = JSON.parse(raw) as Workspace;
  if (
    value.draft &&
    ["gray", "yellow", "garden", "coffee", "chocolate", "honey"].includes(
      value.draft.base,
    )
  ) {
    value.draft.base = COLORS.default.id;
  }
  if (
    typeof value.custom !== "boolean" ||
    (value.custom && !value.draft) ||
    (value.draft && COLORS.find(value.draft.base).id !== value.draft.base)
  )
    throw new Error("Invalid stored appearance workspace");
  return value;
}
