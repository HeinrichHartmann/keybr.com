// The typing text font list of the static app: built-in fonts and remote
// fonts (Google Fonts), shown together and grouped by style. Remote fonts are
// only loaded after the user agreed once (consent), because loading them sends
// the IP address to Google. See docs/fork.md.

export type FontGroup =
  "handwriting" | "historic" | "book" | "reading" | "code" | "retro" | "other";

export const fontGroups: readonly FontGroup[] = [
  "handwriting",
  "historic",
  "book",
  "reading",
  "code",
  "retro",
  "other",
];

export type RemoteFont = {
  readonly family: string;
  readonly group: FontGroup;
};

/**
 * Google Fonts offered in the font menu, a panorama of styles. Every family
 * must exist on Google Fonts and cover the Latin letters including German
 * umlauts and ß.
 */
export const remoteFonts: readonly RemoteFont[] = [
  { family: "Caveat", group: "handwriting" },
  { family: "Patrick Hand", group: "handwriting" },
  { family: "Kalam", group: "handwriting" },
  { family: "Indie Flower", group: "handwriting" },
  { family: "Schoolbell", group: "handwriting" },
  { family: "Architects Daughter", group: "handwriting" },
  { family: "Dancing Script", group: "handwriting" },
  { family: "Handlee", group: "handwriting" },
  { family: "Shadows Into Light", group: "handwriting" },
  { family: "Permanent Marker", group: "handwriting" },
  { family: "Gochi Hand", group: "handwriting" },
  { family: "Neucha", group: "handwriting" },
  { family: "Pacifico", group: "handwriting" },
  { family: "Satisfy", group: "handwriting" },
  { family: "Great Vibes", group: "handwriting" },
  { family: "Sacramento", group: "handwriting" },
  { family: "Courgette", group: "handwriting" },
  { family: "Kaushan Script", group: "handwriting" },
  { family: "Marck Script", group: "handwriting" },
  { family: "Yellowtail", group: "handwriting" },
  { family: "Playball", group: "handwriting" },
  { family: "EB Garamond", group: "historic" },
  { family: "Cormorant Garamond", group: "historic" },
  { family: "Libre Baskerville", group: "historic" },
  { family: "IM Fell English", group: "historic" },
  { family: "Uncial Antiqua", group: "historic" },
  { family: "Cinzel", group: "historic" },
  { family: "Pirata One", group: "historic" },
  { family: "Cardo", group: "historic" },
  { family: "Crimson Text", group: "historic" },
  { family: "MedievalSharp", group: "historic" },
  { family: "Grenze Gotisch", group: "historic" },
  { family: "Literata", group: "book" },
  { family: "Playfair Display", group: "book" },
  { family: "Lora", group: "book" },
  { family: "Crimson Pro", group: "book" },
  { family: "Source Serif 4", group: "book" },
  { family: "Libre Caslon Text", group: "book" },
  { family: "Bitter", group: "book" },
  { family: "PT Serif", group: "book" },
  { family: "Vollkorn", group: "book" },
  { family: "Alegreya", group: "book" },
  { family: "Andika", group: "reading" },
  { family: "Lexend", group: "reading" },
  { family: "Atkinson Hyperlegible", group: "reading" },
  { family: "Comic Neue", group: "reading" },
  { family: "Quicksand", group: "reading" },
  { family: "Fredoka", group: "reading" },
  { family: "Inter", group: "reading" },
  { family: "DM Sans", group: "reading" },
  { family: "Poppins", group: "reading" },
  { family: "Mulish", group: "reading" },
  { family: "Baloo 2", group: "reading" },
  { family: "Varela Round", group: "reading" },
  { family: "Sniglet", group: "reading" },
  { family: "JetBrains Mono", group: "code" },
  { family: "Fira Code", group: "code" },
  { family: "Source Code Pro", group: "code" },
  { family: "IBM Plex Mono", group: "code" },
  { family: "Space Mono", group: "code" },
  { family: "Special Elite", group: "code" },
  { family: "Inconsolata", group: "code" },
  { family: "DM Mono", group: "code" },
  { family: "Cousine", group: "code" },
  { family: "Red Hat Mono", group: "code" },
  { family: "Share Tech Mono", group: "code" },
  { family: "Cutive Mono", group: "code" },
  { family: "Anonymous Pro", group: "code" },
  { family: "Press Start 2P", group: "retro" },
  { family: "Lobster", group: "retro" },
  { family: "Orbitron", group: "retro" },
  { family: "Audiowide", group: "retro" },
  { family: "Bungee", group: "retro" },
  { family: "Righteous", group: "retro" },
  { family: "Chewy", group: "retro" },
  { family: "Bangers", group: "retro" },
  { family: "Silkscreen", group: "retro" },
  { family: "Black Ops One", group: "retro" },
  { family: "Luckiest Guy", group: "retro" },
  { family: "Shrikhand", group: "retro" },
];

/** Groups of the built-in fonts, by name. Unlisted fonts go to "other". */
const builtinGroups: Readonly<Record<string, FontGroup | null>> = {
  "Courier Prime": "code",
  "Gloria Hallelujah": "handwriting",
  "Parisienne": "handwriting",
  "Playpen Sans": "handwriting",
  "Playwrite DE SAS": "handwriting",
  "Fondamento": "historic",
  "UnifrakturMaguntia": "historic",
  "Merriweather": "book",
  "Shantell Sans": "handwriting",
  "Cormorant": "historic",
  "Newsreader": "book",
  "Spectral": "book",
  "Open Sans": "reading",
  "Nunito": "reading",
  "Roboto": "reading",
  "Rubik": "reading",
  "Ubuntu": "reading",
  "Open Dyslexic": "reading",
  "Ubuntu Mono": "code",
  "Share Tech": "code",
  "VT323": "retro",
  "Roboto Mono": "code",
  // Generic browser fonts are not offered.
  "serif": null,
  "sans-serif": null,
  "monospace": null,
  "cursive": null,
};

/**
 * The group of a built-in font, or null if it is not offered. Only the
 * default variant of each font is offered.
 */
export function builtinGroup(font: {
  readonly name: string;
  readonly cssProperties: {
    readonly fontWeight?: unknown;
    readonly fontStyle?: unknown;
  };
}): FontGroup | null {
  const { fontWeight = 400, fontStyle = "normal" } = font.cssProperties;
  if (font.name === "System Sans") return "reading";
  if (String(fontWeight) !== "400" || String(fontStyle) !== "normal") {
    return null;
  }
  const group = builtinGroups[font.name];
  return group === undefined ? "other" : group;
}

export function fallbackOf(group: FontGroup): string {
  switch (group) {
    case "handwriting":
      return "cursive";
    case "code":
      return "monospace";
    case "historic":
    case "book":
      return "serif";
    default:
      return "sans-serif";
  }
}

/** The Google Fonts stylesheet URL for the given families. */
export function stylesheetUrl(
  families: readonly string[],
  text: string | null = null,
): string {
  const params = families.map(
    (family) => `family=${encodeURIComponent(family).replaceAll("%20", "+")}`,
  );
  if (text != null) {
    params.push(`text=${encodeURIComponent(text)}`);
  }
  params.push("display=swap");
  return `https://fonts.googleapis.com/css2?${params.join("&")}`;
}

/** Stylesheet URL to preview every remote font with its own name only. */
export function previewUrl(): string {
  const chars = new Set(remoteFonts.flatMap(({ family }) => [...family]));
  return stylesheetUrl(
    remoteFonts.map(({ family }) => family),
    [...chars].sort().join(""),
  );
}

/**
 * CSS that makes the typing text use a remote font.
 *
 * The typing text draws spaces, tabs and line breaks as private use characters
 * (U+E000..U+E003) that only the built-in fonts have glyphs for. Remote fonts
 * lack them (the browser would draw "E000" boxes), so the built-in font family
 * of the typing text follows the remote font in the font list and supplies
 * these glyphs.
 */
export function overrideCss(
  selector: string,
  font: RemoteFont,
  builtinFamily: string,
): string {
  return (
    `${selector} {` +
    ` font-family: "${font.family}", ${builtinFamily} !important;` +
    ` font-weight: var(--typing-font-weight, 400) !important;` +
    ` font-style: normal !important;` +
    ` }`
  );
}

export function findRemoteFont(family: string): RemoteFont | null {
  // Keep previously saved remote VT323 selections readable.
  if (family === "VT323") return { family, group: "retro" };
  return remoteFonts.find((font) => font.family === family) ?? null;
}

// Storage.

export const consentKey = "static-site.remoteFonts.consent";
export const selectionKey = "static-site.remoteFonts.selection";

/**
 * A selected remote font. It applies while the typing text font setting is
 * still the one that was set when the remote font was selected, so a later
 * choice in the typing settings wins.
 */
export type RemoteSelection = {
  readonly family: string;
  readonly baseFontId: string;
};

type ReadableStorage = Pick<Storage, "getItem">;
type WritableStorage = Pick<Storage, "setItem" | "removeItem">;

export function readConsent(storage: ReadableStorage | null): boolean {
  try {
    return storage?.getItem(consentKey) === "yes";
  } catch {
    return false;
  }
}

export function storeConsent(
  storage: WritableStorage | null,
  consent: boolean,
): void {
  try {
    if (consent) {
      storage?.setItem(consentKey, "yes");
    } else {
      storage?.removeItem(consentKey);
      storage?.removeItem(selectionKey);
    }
  } catch {
    // Storage may be unavailable.
  }
}

export function readSelection(
  storage: ReadableStorage | null,
): RemoteSelection | null {
  try {
    const value = JSON.parse(storage?.getItem(selectionKey) ?? "null");
    if (
      value != null &&
      typeof value.family === "string" &&
      typeof value.baseFontId === "string" &&
      findRemoteFont(value.family) != null
    ) {
      return { family: value.family, baseFontId: value.baseFontId };
    }
  } catch {
    // Invalid or unavailable.
  }
  return null;
}

export function storeSelection(
  storage: WritableStorage | null,
  selection: RemoteSelection | null,
): void {
  try {
    if (selection != null) {
      storage?.setItem(selectionKey, JSON.stringify(selection));
    } else {
      storage?.removeItem(selectionKey);
    }
  } catch {
    // Storage may be unavailable.
  }
}

/** The remote font that currently applies, if any. */
export function activeRemoteFont(
  consent: boolean,
  selection: RemoteSelection | null,
  currentFontId: string,
): RemoteFont | null {
  if (!consent || selection == null || selection.baseFontId !== currentFontId) {
    return null;
  }
  return findRemoteFont(selection.family);
}

// Document helpers.

/** Adds, updates or removes a stylesheet link with the given id. */
export function setStylesheet(id: string, href: string | null): void {
  let link = document.getElementById(id) as HTMLLinkElement | null;
  if (href == null) {
    link?.remove();
    return;
  }
  if (link == null) {
    link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    document.head.append(link);
  }
  if (link.getAttribute("href") !== href) {
    link.setAttribute("href", href);
  }
}

/** Adds, updates or removes a style element with the given id. */
export function setStyle(id: string, css: string | null): void {
  let style = document.getElementById(id) as HTMLStyleElement | null;
  if (css == null) {
    style?.remove();
    return;
  }
  if (style == null) {
    style = document.createElement("style");
    style.id = id;
    document.head.append(style);
  }
  if (style.textContent !== css) {
    style.textContent = css;
  }
}

export function safeLocalStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}
