import { afterEach, beforeEach, describe, it, jest } from "bun:test";
import assert from "node:assert/strict";

import { type GatewayHandler, hookGatewayEvents } from "@api/Gateway";
import { Stores } from "@webpack/common";

import splitLargeMessages, { splitMessage } from ".";
import { compile, pendingFor, resetPatching, runPatched } from "../../renderer/patcher/testing";

beforeEach(() => resetPatching(splitLargeMessages));

describe("SplitLargeMessages", () => {
  it("keeps short messages whole and returns nothing for an empty one", () => {
    assert.deepEqual(splitMessage("", 2000), []);
    assert.deepEqual(splitMessage("Keep this as one message.", 2000), [
      "Keep this as one message.",
    ]);
  });

  it("keeps all the text and prefers to split between words", () => {
    const first = "word ".repeat(399);
    assert.deepEqual(splitMessage(first + "another word", 2000), [first, "another word"]);
  });

  it("splits long unbroken text without dividing an emoji", () => {
    const first = "x".repeat(1999);
    const second = "😀" + "y".repeat(1998);
    assert.deepEqual(splitMessage(first + second + "z", 2000), [first, second, "z"]);
  });

  it("lets the composer send messages over the limit and paste long text", () => {
    const composerModule = compile(
      "function(e,t,n){const l$={_K:e=>e};" +
        'e.exports=(t,t0,e$)=>{const paste=function({channel:e,attachmentKey:t,handleRef:n,editableRef:l,isFocused:s,maxMessageLength:i}){return i}({channel:t,attachmentKey:t,handleRef:t,editableRef:t,isFocused:t,maxMessageLength:e$});let ni=t0.length>e$;return[paste,(0,l$._K)({inputDisabled:!1,isOverCharacterLimit:ni,hasMessageContent:!0}),"channel.lexical-channel-textarea-content.message-character-counter"]}}',
    );
    const [pasteLimit, submit] = runPatched(pendingFor(splitLargeMessages), composerModule)(
      { id: "c" },
      "x".repeat(10),
      5,
    );
    assert.equal(pasteLimit, Infinity);
    assert.equal(submit.isOverCharacterLimit, false);
  });

  describe("sending", () => {
    const registry = new Map<string, GatewayHandler>([["MESSAGE_CREATE", () => {}]]);
    hookGatewayEvents(registry);
    const findLimits = Stores.Limits;
    const findUsers = Stores.Users;
    const sent: string[] = [];
    let send: (content: string) => boolean;

    beforeEach(() => {
      jest.useFakeTimers();
      sent.length = 0;
      Stores.Limits = () => ({ getMaxMessageLength: () => 10 });
      Stores.Users = () => ({ currentUserId: "me", getUser: () => undefined });
      const hookModule = compile(
        "function(e,t,n){const E={useCallback:e=>e};" +
          "e.exports=(({accountKey:e,channel:t,referencedMessage:n,replyingMessage:a})=>{let i=(0,E.useCallback)(s=>(Influx.sent.push(s),!0));return{sendMessage:i,sendOptimisticMessage:null}})}",
      );
      (globalThis as any).Influx.sent = sent;
      send = runPatched(
        pendingFor(splitLargeMessages),
        hookModule,
      )({ channel: { id: "c" } }).sendMessage;
      splitLargeMessages.start!();
    });

    afterEach(() => {
      splitLargeMessages.stop!();
      Stores.Limits = findLimits;
      Stores.Users = findUsers;
      jest.useRealTimers();
    });

    const created = (channelId: string, authorId: string) => {
      registry.get("MESSAGE_CREATE")!({ channel_id: channelId, author: { id: authorId } }, null);
      jest.advanceTimersByTime(0);
    };

    it("sends each part only after the one before it arrives", () => {
      assert.equal(send("one two three four five"), true);
      assert.deepEqual(sent, ["one two "]);
      created("other", "me");
      created("c", "someone else");
      assert.deepEqual(sent, ["one two "]);
      created("c", "me");
      assert.deepEqual(sent, ["one two ", "three "]);
      created("c", "me");
      assert.deepEqual(sent, ["one two ", "three ", "four five"]);
      created("c", "me");
      assert.equal(sent.length, 3);
    });

    it("sends short messages unchanged", () => {
      assert.equal(send("hello"), true);
      assert.deepEqual(sent, ["hello"]);
    });
  });
});
