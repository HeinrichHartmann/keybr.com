import { test } from "node:test";
import { Book, libraryEntries } from "@keybr/content";
import { lessonProps } from "@keybr/lesson";
import { type PracticeFrame } from "@keybr/page-practice";
import { ScreenFrame } from "@keybr/pages-shared";
import { FakePhoneticModel } from "@keybr/phonetic-model";
import { PhoneticModelLoader } from "@keybr/phonetic-model-loader";
import { useSettings } from "@keybr/settings";
import { cleanup, render, waitFor, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { type ComponentType } from "react";
import { equal, isNotNull, isNull } from "rich-assert";
import { App } from "./App.tsx";
import { bookmarks } from "./bookmarks.ts";
import { historyKey, readHistory } from "./custom-text-history.ts";
import { localeStorageKey } from "./locale.ts";
import { lazyPages } from "./pages/index.ts";

const buildInfo = { repositoryUrl: "https://example.com/repo", commit: "abc" };

/** A practice page mock that renders the frame regions supplied by the host. */
function inFrame(Content: ComponentType) {
  return function Page({
    title,
    titleActions,
    context,
    toolbar,
    status,
  }: PracticeFrame) {
    return (
      <ScreenFrame
        title={title ?? "Practice"}
        titleActions={titleActions}
        context={context}
        toolbar={toolbar}
        bottomBar={status}
      >
        <Content />
      </ScreenFrame>
    );
  };
}

const pages = {
  practice: inFrame(() => <div>practice-page</div>),
  customPractice: inFrame(() => <div>custom-practice-page</div>),
  profile: () => <div>profile-page</div>,
  typingTest: () => <div>typing-test-page</div>,
  help: () => <div>help-page</div>,
  layouts: () => <div>layouts-page</div>,
};

test.beforeEach(() => {
  window.matchMedia = (query) => {
    return new (class extends EventTarget {
      matches = false;
      media = query;
    })() as MediaQueryList;
  };
  localStorage.clear();
});

test.afterEach(() => {
  cleanup();
  window.location.hash = "";
});

test("excluded fragments show the practice page", async () => {
  for (const hash of ["#/account", "#/multiplayer", "#/nonsense"]) {
    window.location.hash = hash;
    const r = render(
      <App pages={pages} buildInfo={buildInfo} initial={() => "en"} />,
    );
    await waitFor(() => isNotNull(r.queryByText("practice-page")));
    r.unmount();
  }
});

test("fragment selects the page", async () => {
  window.location.hash = "#/help";
  const r = render(
    <App pages={pages} buildInfo={buildInfo} initial={() => "en"} />,
  );
  await waitFor(() => isNotNull(r.queryByText("help-page")));
  r.unmount();
});

test("Preferences opens on the active test and keeps appearance controls out of input rules", async () => {
  window.location.hash = "#/typing-test";
  const r = render(
    <App pages={pages} buildInfo={buildInfo} initial={() => "en"} />,
  );
  await userEvent.click(await r.findByRole("link", { name: "Preferences" }));
  await r.findByText("Choose what text to type in the test.");
  await userEvent.click(r.getByText("Input", { exact: true }));
  isNotNull(r.queryByText("Stop cursor on error"));
  isNull(r.queryByText("Colored keys"));
  isNull(r.queryByText("Play sounds:"));
  isNotNull(r.queryByRole("button", { name: "Appearance" }));
});

test("Custom Text opens a focused paste area and its own history section", async () => {
  const r = render(
    <App pages={pages} buildInfo={buildInfo} initial={() => "en"} />,
  );
  await userEvent.click(await r.findByRole("link", { name: "Custom Text" }));
  const input = await r.findByRole("textbox", { name: "Paste your text here" });
  equal(document.activeElement, input);
  isNotNull(r.queryByRole("heading", { name: "Past texts" }));
  equal(window.location.hash, "#/custom");
});

test("corner help keeps question marks typable and restores focus on Escape", async () => {
  window.location.hash = "#/custom";
  const r = render(<App pages={pages} initial={() => "en"} />);
  const editor = await r.findByRole("textbox", {
    name: "Paste your text here",
  });
  await userEvent.type(editor, "?");
  equal((editor as HTMLTextAreaElement).value, "?");
  isNull(r.queryByRole("dialog"));
  const help = r.getByRole("button", { name: "Keyboard shortcuts" });
  // jsdom does not implement native modal dialogs.
  const dialog = r.container.querySelector("dialog")!;
  dialog.showModal = () => {
    dialog.open = true;
    dialog.querySelector("button")!.focus();
  };
  dialog.close = () => {
    dialog.open = false;
    dialog.dispatchEvent(new window.Event("close"));
  };
  await userEvent.click(help);
  isNotNull(r.getByRole("dialog", { name: "Keyboard shortcuts" }));
  await userEvent.keyboard("{Escape}");
  await waitFor(() => equal(document.activeElement === editor, true));
  help.focus();
  await userEvent.keyboard("?");
  isNotNull(r.getByRole("dialog", { name: "Keyboard shortcuts" }));
  await userEvent.click(r.getByRole("button", { name: "Close" }));
  await waitFor(() => equal(document.activeElement === help, true));
});

test("Custom Text starts practice on paste and remembers the text", async () => {
  const r = render(
    <App pages={pages} buildInfo={buildInfo} initial={() => "en"} />,
  );
  await userEvent.click(await r.findByRole("link", { name: "Custom Text" }));
  const input = await r.findByRole("textbox", { name: "Paste your text here" });

  await userEvent.paste("\u{1F33B}");
  isNotNull(await r.findByText(/Nothing to type/));
  equal(localStorage.getItem(historyKey), null);

  await userEvent.paste("\u201cHello\u201d \u{1F33B} world");
  equal((input as HTMLTextAreaElement).value, "“Hello” world");
  isNull(r.queryByText("custom-practice-page"));
  equal(localStorage.getItem(historyKey), null);

  await userEvent.click(r.getByRole("button", { name: "Start typing" }));
  await waitFor(() => isNotNull(r.queryByText("custom-practice-page")));
  equal(readHistory(localStorage).length, 1);
  equal(readHistory(localStorage)[0].title, "“Hello” world");
  isNull(r.queryByRole("combobox", { name: "Jump to chapter…" }));

  const titleRow = within(
    r.getByRole("heading", { name: "“Hello” world" }).parentElement!
      .parentElement!,
  );
  await userEvent.click(
    titleRow.getByRole("button", { name: "Paste another text" }),
  );
  isNotNull(r.queryByRole("button", { name: "Remove" }));
  await userEvent.click(r.getByRole("button", { name: "Remove" }));
  equal(readHistory(localStorage).length, 0);
});

test("custom text jumps to the first passage of each chapter", async () => {
  window.location.hash = "#/custom";
  const r = render(<App pages={pages} initial={() => "en"} />);
  await r.findByRole("textbox", { name: "Paste your text here" });
  await userEvent.paste(
    "First\n\nsecond paragraph\n\n\nNext chapter\n\nlast paragraph",
  );
  await userEvent.click(r.getByRole("button", { name: "Start typing" }));
  const jump = () => r.getByRole("combobox", { name: "Jump to chapter…" });
  await userEvent.selectOptions(jump(), "2. Next chapter");
  isNotNull(r.queryByText("Passage 3/4 · 2/2"));
  await userEvent.selectOptions(jump(), "1. First");
  isNotNull(r.queryByText("Passage 1/4 · 1/2"));
});

test("sidebar modes, book selection and language-specific resume", async () => {
  function Trainer() {
    const { settings } = useSettings();
    return <output>{settings.get(lessonProps.type).id}</output>;
  }
  const r = render(
    <App
      pages={{ ...pages, practice: inFrame(Trainer) }}
      buildInfo={buildInfo}
      initial={() => "en"}
    />,
  );
  await r.findByText("guided");
  await userEvent.click(r.getByRole("link", { name: "Common words" }));
  await r.findByText("wordlist");
  await userEvent.click(r.getByRole("link", { name: "Library" }));
  const pick = await r.findByRole("button", { name: /The Call of the Wild/ });
  equal(r.queryByRole("button", { name: /Wunderland/ }), null);
  await userEvent.click(pick);
  await r.findByText("books");
  await userEvent.click(r.getByRole("link", { name: "Guided lessons" }));
  await r.findByText("guided");
  await userEvent.click(r.getByRole("link", { name: "Library" }));
  const resume = await r.findByRole("button", {
    name: /Continue reading.*The Call of the Wild/,
  });
  await userEvent.click(resume);
  await r.findByText("books");
  await userEvent.selectOptions(r.getByLabelText("Language"), "de");
  await userEvent.click(await r.findByRole("button", { name: /Wunderland/ }));
  await r.findByText(Book.DE_ALICE_WONDERLAND.title);
  await userEvent.selectOptions(r.getByLabelText("Sprache"), "en");
  await r.findByText(Book.EN_CALL_WILD.title);
  const location = within(
    r.getByRole("navigation", { name: "Library location" }),
  );
  await userEvent.click(
    location.getByRole("link", { name: "Stories & novels" }),
  );
  await r.findByRole("button", { name: /Wonderland/ });
  r.unmount();
});

test("the old Goethe folder opens Poetry and search uses the typing language", async () => {
  window.location.hash = "#/books/pick/poetry/goethe";
  const r = render(
    <App pages={pages} buildInfo={buildInfo} initial={() => "de"} />,
  );
  await r.findByRole("heading", { name: "Gedichte", level: 1 });
  const main = within(r.getByRole("main"));
  // The typing language is applied on the first visit, shortly after the
  // first render.
  await main.findByRole("button", { name: /Meeresstille/ });
  equal(window.location.hash, "#/books/pick/poetry");
  const search = main.getByRole("searchbox");
  await userEvent.type(search, "erlkonig");
  await main.findByRole("heading", { name: "Suchergebnisse" });
  equal(main.getAllByRole("listitem").length, 1);
  isNotNull(main.queryByRole("button", { name: /Erlkönig/ }));
  await userEvent.clear(search);
  await userEvent.type(search, "weihnachtslieder");
  equal(main.getAllByRole("listitem").length, 5);
  await userEvent.clear(search);
  await userEvent.type(search, "not a title");
  await main.findByText(/Keine passenden Texte/);
  equal(main.queryAllByRole("listitem").length, 0);
  await userEvent.clear(search);
  isNotNull(main.queryByRole("button", { name: /Meeresstille/ }));
});

test("chapter jumps reach late chapters and restart previously read chapters", async () => {
  function Trainer() {
    const { settings } = useSettings();
    return <output>{settings.get(lessonProps.books.paragraphIndex)}</output>;
  }
  window.location.hash = "#/books/pick/all?q=Peter";
  const r = render(
    <App
      pages={{ ...pages, practice: inFrame(Trainer) }}
      buildInfo={buildInfo}
      initial={() => "en"}
    />,
  );
  await userEvent.click(await r.findByRole("button", { name: /Peter Pan/ }));
  const chapter = libraryEntries
    .find(({ id }) => id === Book.EN_PETER_PAN.id)!
    .chapters.at(-1)!;
  const position = {
    book: Book.EN_PETER_PAN,
    paragraphIndex: chapter.paragraphIndex,
    wordIndex: 75,
    wordList: Array<string>(100).fill("word"),
  };
  for (let attempt = 0; attempt < 2; attempt++) {
    const select = await r.findByRole("combobox", { name: "Jump to chapter…" });
    bookmarks.save(position);
    await userEvent.selectOptions(select, chapter.id);
    await waitFor(() => equal(r.getByRole("status").textContent, "1224"));
    equal(bookmarks.restore(position), 0);
    equal(
      (
        r.getByRole("combobox", {
          name: "Jump to chapter…",
        }) as HTMLSelectElement
      ).value,
      "",
    );
  }
  equal(
    within(r.getByRole("navigation", { name: "Library location" }))
      .getByRole("link", { name: "Stories & novels" })
      .getAttribute("href"),
    "#/books/pick/fiction",
  );
});

test("switching the language changes shell texts and applies the setup", async () => {
  window.location.hash = "#/";
  localStorage.setItem("settings", '{"marker":1}');
  localStorage.setItem(localeStorageKey, "en");
  const r = render(
    <App pages={pages} buildInfo={buildInfo} initial={() => "en"} />,
  );
  await waitFor(() => isNotNull(r.queryByText("Source code")));

  await userEvent.selectOptions(r.getByLabelText("Language"), "de");

  await waitFor(() => isNotNull(r.queryByText("Quellcode")));
  equal(localStorage.getItem(localeStorageKey), "de");
  await waitFor(() => {
    const settings = JSON.parse(localStorage.getItem("settings") ?? "{}");
    equal(settings.marker, 1);
    equal(settings["keyboard.layout"], "de-de");
  });
  equal(document.documentElement.getAttribute("lang"), "de");
  isNotNull(r.queryByText("practice-page"));

  r.unmount();
});

test("first visit applies the setup of the browser language", async () => {
  window.location.hash = "#/";
  const r = render(
    <App pages={pages} buildInfo={buildInfo} initial={() => "de"} />,
  );

  await waitFor(() => equal(localStorage.getItem(localeStorageKey), "de"));
  await waitFor(() => {
    const settings = JSON.parse(localStorage.getItem("settings") ?? "{}");
    equal(settings["keyboard.language"], "de");
    equal(settings["keyboard.layout"], "de-de");
    equal(settings["typingTest.textSource.language"], "de");
  });

  r.unmount();
});

test("a stored choice leaves the settings unchanged", async () => {
  window.location.hash = "#/";
  localStorage.setItem("settings", '{"marker":1}');
  localStorage.setItem(localeStorageKey, "de");
  const r = render(
    <App pages={pages} buildInfo={buildInfo} initial={() => "de"} />,
  );

  await waitFor(() => isNotNull(r.queryByText("Quellcode")));
  await new Promise((resolve) => setTimeout(resolve, 100));
  equal(localStorage.getItem("settings"), '{"marker":1}');

  r.unmount();
});

test("the shell stays mounted across routes and each screen has one title", async (t) => {
  t.mock.method(PhoneticModelLoader, "loader", FakePhoneticModel.loader);
  window.location.hash = "#/books/pick";
  const r = render(
    <App
      pages={{ ...pages, help: lazyPages.help, layouts: lazyPages.layouts }}
      buildInfo={buildInfo}
      initial={() => "en"}
    />,
  );
  await r.findByRole("heading", { name: "Library", level: 1 });
  const main = r.getByRole("main");
  const sidebarLink = r.getByRole("link", { name: "Help" });
  for (const [link, title] of [
    ["Custom Text", "Custom Text"],
    ["Common words", "Common words"],
    ["Guided lessons", "Guided lessons"],
    ["Help", "Help"],
    ["Layouts", "Layouts"],
  ]) {
    await userEvent.click(r.getByRole("link", { name: link }));
    await within(main).findByRole("heading", { name: title, level: 1 });
    equal(within(main).getAllByRole("heading", { level: 1 }).length, 1);
    equal(r.getByRole("main"), main);
    equal(r.getByRole("link", { name: "Help" }), sidebarLink);
  }
  r.unmount();
});
