import assert from "node:assert/strict";
import { test } from "node:test";
import { fitVersePage } from "./verse-fit.ts";

test("the clef gutter is reserved on wrapped rows", () => {
  const fit = fitVersePage([[[2, 2, 2, 2]]], true, 92, 40, 20, 1, 1);
  assert.ok(fit.size < 20);
  assert.ok(fit.width <= 92 && fit.height <= 40);
});

test("a poem reserves room for the widest line and the tallest stanza independently", () => {
  const fit = fitVersePage(
    [[[8]], [[1], [1], [1], [1]]],
    false,
    82,
    50,
    24,
    1.25,
  );
  assert.ok(fit.size <= 10 && fit.size > 9.875, "four lines fit at 10px");
  assert.equal(fit.width, 82);
  assert.equal(fit.height, 50);
});

test("a fixed size is retained for a short verse but a longer one wraps and shrinks", () => {
  const short = [[2, 2]];
  const long = [[2, 2, 2, 2, 2, 2]];
  assert.equal(fitVersePage([short], true, 110, 50, 24, 1.25).size, 24);
  const fit = fitVersePage([long], true, 110, 50, 24, 1.25);
  assert.ok(fit.size < 24 && fit.size > 9);
  assert.ok(fit.height <= 50 && fit.width <= 110);
});
