import { test } from "node:test";
import { FakeHttpResponse, useAdapter } from "@fastr/fetch";
import { FakeIntlProvider } from "@keybr/intl";
import { lessonProps, LessonType, wordsPerLessonProp } from "@keybr/lesson";
import { names } from "@keybr/lesson-ui";
import { FakePhoneticModel } from "@keybr/phonetic-model";
import { PhoneticModelLoader } from "@keybr/phonetic-model-loader";
import {
  FakeResultContext,
  RecentPracticeProvider,
  ResultFaker,
} from "@keybr/result";
import { FakeSettingsContext, Settings } from "@keybr/settings";
import { HardMode, hardModeProp } from "@keybr/textinput";
import { PortalContainer } from "@keybr/widget";
import { fireEvent, render, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { equal, includes, isNotNull } from "rich-assert";
import { PracticeFrameContext } from "./frame.ts";
import { PracticeScreen } from "./PracticeScreen.tsx";

const faker = new ResultFaker();

test("completion shows retries and comparable progress without losing the next passage", async () => {
  PhoneticModelLoader.loader = FakePhoneticModel.loader;
  const r = render(
    <FakeIntlProvider>
      <FakeSettingsContext
        initialSettings={new Settings()
          .set(lessonProps.type, LessonType.CUSTOM)
          .set(lessonProps.customText.content, "abc")
          .set(wordsPerLessonProp, 5)
          .set(hardModeProp, HardMode.Word)}
      >
        <FakeResultContext initialResults={[]}>
          <RecentPracticeProvider userId="review-test">
            <PracticeScreen />
          </RecentPracticeProvider>
        </FakeResultContext>
      </FakeSettingsContext>
    </FakeIntlProvider>,
  );
  await r.findByRole("button", { name: /^Retry word on error/ });
  const input = r.container.querySelector("textarea")!;
  await userEvent.type(input, "axabc abc abc abc abc");
  includes(r.getByRole("status").textContent!, "1 word retry");
  includes(r.getByRole("status").textContent!, "95.2%");
  const statistics = r.getByRole("button", { name: "Statistics" });
  await userEvent.click(statistics);
  includes(r.getByRole("status").textContent!, "1 word retry");
  equal(r.queryByText("View progress"), null);
  equal(r.queryByRole("region", { name: "Last lesson" }), null);
  await userEvent.click(statistics);
  await userEvent.click(r.getByText("View progress"));
  isNotNull(r.getByRole("table"));
  equal(r.queryByRole("list", { name: "Accuracy" }), null);
  await userEvent.type(input, "a");
  equal(r.queryByText("View progress"), null);
  await userEvent.keyboard("bc abc abc abc abc");
  await userEvent.click(r.getByText("View progress"));
  isNotNull(r.getByText("Previous average (1)"));
  await userEvent.click(r.getByRole("button", { name: "Speed" }));
  isNotNull(r.getByRole("list", { name: "Speed" }));
  r.unmount();
});

test("hard mode cycles in place and flashes the retry target on every error", async (t) => {
  const animate = t.mock.method(HTMLElement.prototype, "animate");
  const flashes = () =>
    animate.mock.calls.filter(
      ({ arguments: [frames, options] }) =>
        Array.isArray(frames) &&
        frames[0]?.color === "#dc282d" &&
        !("backgroundColor" in frames[0]) &&
        typeof options === "object" &&
        options.duration === 350 &&
        options.easing === "ease-out",
    );
  PhoneticModelLoader.loader = FakePhoneticModel.loader;
  const r = render(
    <FakeIntlProvider>
      <FakeSettingsContext
        initialSettings={new Settings()
          .set(lessonProps.type, LessonType.CUSTOM)
          .set(lessonProps.customText.content, "abcdefghij")}
      >
        <FakeResultContext initialResults={faker.nextResultList(10)}>
          <PracticeScreen />
        </FakeResultContext>
      </FakeSettingsContext>
    </FakeIntlProvider>,
  );
  const button = await r.findByRole("button", { name: /^Hard mode off/ });
  const input = r.container.querySelector("textarea")!;
  await userEvent.type(input, "ab");
  await userEvent.click(button);
  equal(document.activeElement, input);
  await userEvent.keyboard("c");
  isNotNull(r.queryByText("abc", { selector: "span" }));
  await userEvent.keyboard("x");
  const word = r.container.querySelector("[data-retry-word]");
  isNotNull(word);
  equal(flashes().length, word!.children.length);
  equal(
    flashes().every(
      ({ this: node }) =>
        node instanceof HTMLElement && node.parentElement === word,
    ),
    true,
  );
  const count = flashes().length;
  await userEvent.keyboard("x");
  equal(flashes().length, count * 2);
  await userEvent.keyboard("ab");
  equal(r.container.querySelector("[data-retry-word]"), null);
  await userEvent.click(button);
  isNotNull(r.queryByRole("button", { name: /^Retry lesson on error/ }));
  await userEvent.keyboard("x");
  const words = r.container.querySelectorAll("[data-retry-word]");
  equal(words.length > 1, true);
  equal(flashes().at(-1)?.this, words[words.length - 1].lastElementChild);
  await userEvent.keyboard("abc");
  isNotNull(r.queryByText("abc", { selector: "span" }));
  await userEvent.click(button);
  equal(button.getAttribute("aria-pressed"), "false");
  r.unmount();
});

test("capital display accepts lowercase without restarting the passage", async () => {
  PhoneticModelLoader.loader = FakePhoneticModel.loader;
  const r = render(
    <FakeIntlProvider>
      <FakeSettingsContext
        initialSettings={new Settings()
          .set(lessonProps.type, LessonType.CUSTOM)
          .set(lessonProps.customText.lowercase, false)
          .set(lessonProps.customText.content, "aBcdefghij")}
      >
        <FakeResultContext initialResults={faker.nextResultList(10)}>
          <PracticeScreen />
        </FakeResultContext>
      </FakeSettingsContext>
    </FakeIntlProvider>,
  );
  const button = await r.findByRole("button", {
    name: "Accept lowercase for capital letters",
  });
  const passage = r.container.querySelector("[data-practice-passage]")!;
  await userEvent.type(passage.querySelector("textarea")!, "a");
  await userEvent.click(button);
  equal(button.getAttribute("aria-pressed"), "true");
  equal(passage.hasAttribute("data-capitals"), false);
  await userEvent.click(button);
  equal(passage.hasAttribute("data-capitals"), true);
  await userEvent.keyboard("b");
  isNotNull(r.queryByText("aB", { selector: "span" }));
  await userEvent.click(button);
  equal(button.getAttribute("aria-pressed"), "false");
  equal(passage.hasAttribute("data-capitals"), false);
  r.unmount();
});

test("render", async () => {
  PhoneticModelLoader.loader = FakePhoneticModel.loader;
  const jumps: number[] = [];

  const r = render(
    <FakeIntlProvider>
      <FakeSettingsContext
        initialSettings={new Settings()
          .set(lessonProps.type, LessonType.CUSTOM)
          .set(lessonProps.customText.content, "abcdefghij")}
      >
        <FakeResultContext initialResults={faker.nextResultList(100)}>
          <PracticeFrameContext.Provider
            value={{
              readingPosition: {
                chapter: 1,
                chapters: 3,
                unit: "paragraph",
                number: 1,
                total: 5,
              },
              jumpToChapter: (n) => jumps.push(n),
            }}
          >
            <PracticeScreen />
          </PracticeFrameContext.Provider>
          <PortalContainer />
        </FakeResultContext>
      </FakeSettingsContext>
    </FakeIntlProvider>,
  );

  isNotNull(await r.findByTitle("Change lesson settings", { exact: false }));
  includes(r.container.textContent!, "abcdefghij");
  const passageInput = r.container.querySelector("textarea")!;
  const previous = r.getByRole("button", {
    name: "Previous passage",
  }) as HTMLButtonElement;
  passageInput.focus();
  fireEvent.keyDown(passageInput, { key: "ArrowDown", repeat: true });
  fireEvent.keyDown(passageInput, { key: "ArrowDown", ctrlKey: true });
  await userEvent.keyboard("{ArrowUp}{ArrowDown}");
  equal(jumps.join(","), "2");
  fireEvent.keyDown(passageInput, { key: "ArrowRight", ctrlKey: true });
  fireEvent.keyDown(passageInput, { key: "ArrowRight", repeat: true });
  fireEvent.keyDown(previous.parentElement!, { key: "ArrowRight" });
  equal(previous.disabled, true);
  await userEvent.keyboard("{ArrowRight}");
  equal(previous.disabled, false);
  await userEvent.keyboard("{ArrowLeft}");
  equal(previous.disabled, true);
  equal(r.queryByRole("slider", { name: "Words per lesson" }), null);
  await userEvent.click(
    r.getByRole("button", { name: /20 words: Words per lesson/ }),
  );
  const slider = r.getByRole("slider", {
    name: "Words per lesson",
  }) as HTMLInputElement;
  slider.stepDown();
  equal(slider.valueAsNumber, 15);
  fireEvent.change(slider, {
    target: { value: "25" },
  });
  await waitFor(() =>
    equal(r.container.textContent?.match(/abcdefghij/g)?.length, 25),
  );
  isNotNull(r.queryByRole("button", { name: /25 words: Words per lesson/ }));

  r.unmount();
});

test("view, font size and sound changes preserve the current passage", async (t) => {
  const previous = useAdapter(
    FakeHttpResponse.of(new Blob([], { type: "audio/mpeg" }), {
      headers: { "Content-Type": "audio/mpeg" },
    }),
  );
  t.after(() => {
    useAdapter(previous);
  });
  PhoneticModelLoader.loader = FakePhoneticModel.loader;

  const r = render(
    <FakeIntlProvider>
      <FakeSettingsContext
        initialSettings={new Settings()
          .set(lessonProps.type, LessonType.CUSTOM)
          .set(lessonProps.customText.content, "abcdefghij")}
      >
        <FakeResultContext initialResults={faker.nextResultList(100)}>
          <PracticeFrameContext.Provider
            value={{ title: "Host title", toolbar: <button>host-tool</button> }}
          >
            <PracticeScreen />
          </PracticeFrameContext.Provider>
          <PortalContainer />
        </FakeResultContext>
      </FakeSettingsContext>
    </FakeIntlProvider>,
  );

  isNotNull(await r.findByRole("heading", { name: "Host title", level: 1 }));
  isNotNull(r.queryByRole("button", { name: "host-tool" }));
  const input = r.container.querySelector("textarea");
  isNotNull(input);
  const keyboard = r.getByRole("button", { name: "Keyboard" });
  const statistics = r.getByRole("button", { name: "Statistics" });
  await userEvent.type(input!, "abc");
  for (const [button, keys, stats] of [
    [keyboard, true, false],
    [statistics, true, true],
    [keyboard, false, true],
    [statistics, false, false],
  ] as const) {
    await userEvent.click(button);
    equal(keyboard.getAttribute("aria-pressed"), String(keys));
    equal(statistics.getAttribute("aria-pressed"), String(stats));
    equal(document.getElementById(names.keyboard) != null, keys);
    equal(document.getElementById(names.indicators) != null, stats);
    equal(r.container.querySelector("textarea"), input);
    equal(document.activeElement, input);
    isNotNull(r.queryByText("abc", { selector: "span" }));
  }
  await userEvent.selectOptions(
    r.getByLabelText("Font size"),
    r.getByRole("option", { name: "L" }),
  );
  const speaker = r.getByRole("button", { name: "Keyboard sounds" });
  equal(speaker.getAttribute("aria-pressed"), "false");
  await userEvent.click(speaker);
  equal(speaker.getAttribute("aria-pressed"), "true");
  await userEvent.click(speaker);
  equal(speaker.getAttribute("aria-pressed"), "false");
  equal(document.activeElement, input);
  await userEvent.keyboard("d");
  isNotNull(r.queryByText("abcd", { selector: "span" }));

  r.unmount();
});
