import { beforeEach, describe, it } from "bun:test";
import assert from "node:assert/strict";

import { hookGatewayEvents, type GatewayHandler } from "@api/Gateway";
import { moduleCache } from "@webpack/patchWebpack";

import keywordNotify, { matchesKeywords } from ".";
import { compile, pendingFor, resetPatching, runPatched } from "../../renderer/patcher/testing";

beforeEach(() => resetPatching(keywordNotify));

describe("KeywordNotify", () => {
  const store = keywordNotify.settings.store as Record<string, unknown>;
  beforeEach(() => {
    store.keywords = "cat, deploy failed, /colou?r/";
    store.wholeWords = true;
    store.caseSensitive = false;
    store.ignoreUsers = "";
    store.ignoreChannels = "";
    store.ignoreServers = "";
  });

  it("matches whole words, phrases, and regular expressions", () => {
    assert.equal(matchesKeywords("The CAT is here"), true);
    assert.equal(matchesKeywords("new category"), false, "whole words only");
    assert.equal(matchesKeywords("prod: deploy failed again"), true);
    assert.equal(matchesKeywords("what color is it"), true);
    assert.equal(matchesKeywords("nothing to see"), false);
    store.wholeWords = false;
    assert.equal(matchesKeywords("new category"), true);
  });

  it("shows Fluxer's own notification unless Fluxer already handled the message", async () => {
    const claimed = new Set<string>();
    const shown: string[] = [];
    moduleCache.set("keyword-notify", {
      exports: {
        validateNotificationData: (message: { id: string; content: string }) =>
          claimed.has(message.id) || message.content.includes("blocked") ? null : message,
        claimNotification: (id: string) => !claimed.has(id) && !!claimed.add(id),
        showBackgroundNotification: async (message: { content: string }) => {
          shown.push(message.content);
        },
      },
    });
    const registry = new Map<string, GatewayHandler>([
      [
        "MESSAGE_CREATE",
        (message) => {
          if (message.content.includes("@me")) claimed.add(message.id);
        },
      ],
    ]);
    hookGatewayEvents(registry);
    const receive = (id: string, content: string) =>
      registry.get("MESSAGE_CREATE")!(
        { id, content, channel_id: "11", guild_id: "20", author: { id: "2", username: "kim" } },
        undefined,
      );
    keywordNotify.start();
    try {
      receive("1", "a cat elsewhere");
      receive("2", "a cat for @me");
      receive("3", "a cat from someone blocked");
      receive("4", "a dog");
      await new Promise((resolve) => setTimeout(resolve));
      assert.deepEqual(shown, ["a cat elsewhere"]);
    } finally {
      keywordNotify.stop();
      moduleCache.delete("keyword-notify");
    }
  });

  it("highlights keyword hits with Fluxer's mention class", () => {
    const rowModule = compile(
      "function(e,t,n){const eM={L8:'mentioned'},eG={Z:()=>!1};" +
        'e.exports=(C,b)=>[!C&&b.isMentioned()&&!(0,eG.Z)(b)&&eM.L8,"channel.message.article.alt-click"]}',
    );
    const classes = runPatched(pendingFor(keywordNotify), rowModule);
    const row = (content: string, author = "2") => ({
      content,
      author: { id: author },
      channelId: "10",
      guildId: "20",
      isMentioned: () => false,
    });
    assert.equal(classes(false, row("a cat appears"))[0], "mentioned");
    assert.equal(classes(false, row("a dog appears"))[0], false);

    store.ignoreUsers = "3, 4";
    assert.equal(classes(false, row("a cat appears"))[0], "mentioned");
    assert.equal(classes(false, row("a cat appears", "4"))[0], false);
    store.ignoreUsers = "";
    store.ignoreChannels = "10";
    assert.equal(classes(false, row("a cat appears"))[0], false);
    store.ignoreChannels = "100";
    store.ignoreServers = "20 21";
    assert.equal(classes(false, row("a cat appears"))[0], false);
  });
});
