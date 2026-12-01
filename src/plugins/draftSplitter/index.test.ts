import { describe, it } from "bun:test";
import assert from "node:assert/strict";

import { splitDraft } from "./index";

describe("DraftSplitter", () => {
  it("preserves short drafts and returns no messages for an empty draft", () => {
    assert.deepEqual(splitDraft(""), []);
    assert.deepEqual(splitDraft("Keep this as one message."), ["Keep this as one message."]);
  });

  it("preserves all text and prefers a word boundary", () => {
    const first = "word ".repeat(399);
    const draft = first + "another word";
    assert.deepEqual(splitDraft(draft), [first, "another word"]);
  });

  it("splits long unbroken text without dividing an emoji", () => {
    const first = "x".repeat(1999);
    const second = "😀" + "y".repeat(1998);
    assert.deepEqual(splitDraft(first + second + "z"), [first, second, "z"]);
  });
});
