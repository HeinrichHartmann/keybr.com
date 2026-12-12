import { deepStrictEqual } from "node:assert";
import { test } from "node:test";
import { PlaySounds, soundProps } from "@keybr/textinput-sounds";
import { equal } from "rich-assert";
import { applyThemeAttributes } from "./theme.ts";
import {
  preset,
  readWorkspace,
  themeValues,
  withTheme,
  workspaceKey,
} from "./theme-presets.ts";

test("retired theme cookies and custom draft bases fall back to System", () => {
  const element = document.createElement("html");
  for (const base of [
    "gray",
    "yellow",
    "garden",
    "coffee",
    "chocolate",
    "honey",
  ]) {
    const cookie = encodeURIComponent(JSON.stringify({ color: base }));
    equal(applyThemeAttributes(element, `prefs=${cookie}`).color, "system");
    const draft = {
      base,
      values: { "textDisplay.boldInk": true },
      remote: null,
    };
    localStorage.setItem(workspaceKey, JSON.stringify({ custom: true, draft }));
    try {
      deepStrictEqual(readWorkspace(), {
        custom: true,
        draft: { ...draft, base: "system" },
      });
    } finally {
      localStorage.removeItem(workspaceKey);
    }
  }
});

test("System, Light and Dark differ only in palette", () => {
  const light = themeValues(preset("light"));
  for (const id of ["system", "dark"]) {
    deepStrictEqual(themeValues(preset(id)), light);
  }
});

test("selecting a preset restores its playback without changing the volume", () => {
  const muted = preset("music")
    .set(soundProps.playSounds, PlaySounds.None)
    .set(soundProps.soundVolume, 0.25);
  const sounding = withTheme(muted, preset("typewriter-dark"));
  equal(sounding.get(soundProps.playSounds), PlaySounds.KeysOnly);
  equal(sounding.get(soundProps.soundVolume), 0.25);
  equal(
    withTheme(sounding, preset("handwriting")).get(soundProps.playSounds),
    PlaySounds.None,
  );
});

test("apply color from cookie, interface font is always the default", () => {
  const element = document.createElement("html");
  applyThemeAttributes(
    element,
    "prefs=%7B%22color%22%3A%22dark%22%2C%22font%22%3A%22spectral%22%7D",
  );
  equal(element.getAttribute("data-color"), "dark");
  equal(element.getAttribute("data-font"), "open-sans");
});

test("defaults for missing or invalid cookie", () => {
  const a = document.createElement("html");
  applyThemeAttributes(a, "");
  const b = document.createElement("html");
  applyThemeAttributes(b, "prefs=%%%garbage%%%");
  equal(a.getAttribute("data-color"), b.getAttribute("data-color"));
  equal(a.getAttribute("data-font"), b.getAttribute("data-font"));
  equal(a.hasAttribute("data-color"), true);
});
