import { beforeEach, describe, it, jest, mock } from "bun:test";
import assert from "node:assert/strict";

import { getPluginData } from "@api/Settings";
import * as common from "@webpack/common";

import messageLogger from ".";
import { compile, pendingFor, resetPatching, runPatched } from "../../renderer/patcher/testing";

beforeEach(() => resetPatching(messageLogger));

interface FakeMessage {
  id: string;
  channelId: string;
  guildId: string;
  content: string;
  flags: number;
  state: string;
  timestamp: Date;
  editedTimestamp: Date | null;
  author: { id: string };
  withUpdates(updates: Partial<FakeMessage>): FakeMessage;
  toJSON(): object;
}

interface FakeWire {
  id: string;
  content: string;
  flags?: number;
}

function message(id: string, content: string, flags = 0): FakeMessage {
  return {
    id,
    channelId: "c",
    guildId: "g",
    content,
    flags,
    state: "SENT",
    timestamp: new Date(0),
    editedTimestamp: null,
    author: { id: "author" },
    withUpdates(updates) {
      return { ...this, ...updates };
    },
    toJSON() {
      return {
        id: this.id,
        channel_id: this.channelId,
        content: this.content,
        flags: this.flags,
        blocked: false,
        author: { id: "author", username: "author", email: "author@example.com" },
        referenced_message: {
          id: "0",
          channel_id: this.channelId,
          author: { id: "me", username: "me", email: "me@example.com" },
        },
      };
    },
  };
}

class FakeChannelMessages {
  constructor(readonly messages: Map<string, FakeMessage>) {}
  has(id: string) {
    return this.messages.has(id);
  }
  get(id: string) {
    return this.messages.get(id);
  }
  first() {
    return [...this.messages.values()][0];
  }
  last() {
    return [...this.messages.values()].at(-1);
  }
  applyLoadedWindow({ windowMessages }: { windowMessages: FakeWire[] }) {
    return new FakeChannelMessages(
      new Map(
        windowMessages
          .toReversed()
          .map((wire) => [wire.id, message(wire.id, wire.content, wire.flags)]),
      ),
    );
  }
  update(id: string, updater: (current: FakeMessage) => FakeMessage) {
    const next = new Map(this.messages);
    next.set(id, updater(this.messages.get(id)!));
    return new FakeChannelMessages(next);
  }
  remove(id: string) {
    return this.removeIds([id]);
  }
  removeIds(ids: string[]) {
    const next = new Map(this.messages);
    for (const id of ids) next.delete(id);
    return new FakeChannelMessages(next);
  }
}

const storeModule = compile(
  "function(e,t,n){const s={W:null};" +
    "class M{commitMessages(e){s.W.current=e}notifyChange(){}forgetHeldMessages(e,t){}patchDeferredOlderMessages(e,t){return!1}" +
    "handleMessageDelete(e){this.forgetHeldMessages(e.channelId,[e.id]);let t=s.W.get(e.channelId);if(!t?.has(e.id))return!1;let n=t;return n=n.remove(e.id),this.commitMessages(n),this.notifyChange(),!0}" +
    "handleMessageDeleteBulk(e){this.forgetHeldMessages(e.channelId,e.ids);let t=s.W.get(e.channelId);if(!t)return!1;let n=t.removeIds(e.ids);if(n===t)return!1;return this.commitMessages(n),this.notifyChange(),!0}" +
    'handleMessageUpdate(e){let t=e.message.id,n=e.message.channel_id,r=this.patchDeferredOlderMessages(n,n=>n.id!==t?n:{...n,...e.message}),i=s.W.get(n);if(!i?.has(t))return r;let a=i.update(t,t=>t.isEditing&&void 0===e.message.state?t.withUpdates({...e.message,state:"SENT"}):t.withUpdates(e.message));return this.commitMessages(a),this.notifyChange(),!0}' +
    "handleLoadMessagesSuccess(e){let t,n=s.W.getOrCreate(e.channelId);t=null!=e.reconcileSeeded&&n.ready&&null==e.jump?n.mergeSeededNewer(e.messages,!0===e.hasMoreAfter):n.applyLoadedWindow({windowMessages:e.messages,isBefore:e.isBefore,isAfter:e.isAfter,jump:e.jump,hasMoreBefore:e.hasMoreBefore,hasMoreAfter:e.hasMoreAfter,cached:e.cached});return this.commitMessages(t),this.notifyChange(),!1}}" +
    "e.exports={store:new M,channels:s}}",
);

describe("MessageLogger", () => {
  beforeEach(() => {
    const data = getPluginData(messageLogger.name);
    delete data.ignoreUsers;
    delete data.ignoreChannels;
    delete data.ignoreServers;
    data.saveLogs = false;
  });

  function renderPastEdits(message: FakeMessage): unknown {
    void mock.module("@webpack/common", () => ({
      ...common,
      React: {
        createElement: (type: unknown, props: object | null, ...children: unknown[]) => ({
          type,
          props: { ...props, children },
        }),
        useSyncExternalStore: (_subscribe: unknown, getSnapshot: () => unknown) => getSnapshot(),
      },
    }));
    const props = { message: message as any, Markdown: () => null, options: {} };
    const boundary = messageLogger.PastEdits(props) as any;
    const [pastEdits] = boundary.props.children;
    return pastEdits.type(pastEdits.props);
  }

  function setup() {
    const pending = pendingFor(messageLogger);
    const { store, channels } = runPatched(pending, storeModule);
    assert.equal(pending.length, 7, "only the patches for other modules are left");
    channels.W = {
      current: new FakeChannelMessages(
        new Map([
          ["1", message("1", "hello")],
          ["2", message("2", "world")],
        ]),
      ),
      get() {
        return this.current;
      },
      getOrCreate() {
        return this.current;
      },
    };
    return { store, channels: channels.W };
  }

  it("marks deleted messages instead of removing them", () => {
    const { store, channels } = setup();
    assert.equal(store.handleMessageDelete({ channelId: "c", id: "1" }), true);
    const kept = channels.current.get("1");
    assert.ok(kept, "message is still in the store");
    assert.equal(messageLogger.isDeleted(kept), true);
    assert.equal(messageLogger.isDeleted(channels.current.get("2")), false);
  });

  it("marks bulk-deleted messages", () => {
    const { store, channels } = setup();
    store.handleMessageDeleteBulk({ channelId: "c", ids: ["1", "2"] });
    assert.equal(messageLogger.isDeleted(channels.current.get("1")), true);
    assert.equal(messageLogger.isDeleted(channels.current.get("2")), true);
  });

  it("still removes messages that were never sent", () => {
    const { store, channels } = setup();
    channels.current = channels.current.update("1", (current: FakeMessage) =>
      current.withUpdates({ state: "FAILED" }),
    );
    store.handleMessageDelete({ channelId: "c", id: "1" });
    assert.equal(channels.current.get("1"), undefined);
  });

  it("saves deleted messages and restores them when Fluxer loads the channel again", () => {
    const writes: any[] = [];
    void mock.module("@api/DataStore", () => ({
      getData: async () => undefined,
      deleteData: async () => {},
      setData: async (_key: string, value: unknown) => void writes.push(value),
    }));
    jest.useFakeTimers();
    try {
      const data = getPluginData(messageLogger.name);
      data.saveLogs = true;
      const { store, channels } = setup();
      store.handleMessageDelete({ channelId: "c", id: "1" });
      jest.advanceTimersByTime(1000);
      assert.equal(writes.length, 1);
      assert.deepEqual(writes[0].deleted, [
        {
          id: "1",
          channel_id: "c",
          content: "hello",
          flags: 1 << 30,
          author: { id: "author", username: "author" },
          mentions: undefined,
          referenced_message: {
            id: "0",
            channel_id: "c",
            author: { id: "me", username: "me" },
            mentions: undefined,
            referenced_message: undefined,
          },
        },
      ]);

      const loaded = [{ id: "2", content: "world" }];
      store.handleLoadMessagesSuccess({ channelId: "c", messages: loaded });
      assert.deepEqual([...channels.current.messages.keys()], ["1", "2"]);
      assert.equal(messageLogger.isDeleted(channels.current.get("1")), true);
      assert.equal(channels.current.get("1").content, "hello");
      assert.equal(loaded.length, 1, "Fluxer's own list is left alone");

      store.handleLoadMessagesSuccess({ channelId: "other", messages: loaded });
      assert.deepEqual([...channels.current.messages.keys()], ["2"], "other channels are skipped");

      data.saveLogs = false;
      store.handleLoadMessagesSuccess({ channelId: "c", messages: loaded });
      assert.deepEqual([...channels.current.messages.keys()], ["2"]);
    } finally {
      jest.useRealTimers();
    }
  });

  it("tags deleted rows", () => {
    const rowModule = compile(
      "function(e,t,n){" +
        'e.exports=(b,ty)=>({"data-flx-edited":null!=b.editedTimestamp?"true":void 0,"data-flx-compact":void 0,className:ty,ref:null})}',
    );
    const props = runPatched(pendingFor(messageLogger), rowModule);
    assert.equal(props(message("1", "hi"), "row")["data-influx-deleted"], undefined);
    assert.equal(props(message("1", "hi", 1 << 30), "row")["data-influx-deleted"], "true");
  });

  it("gives deleted messages Fluxer's failed-message text class", () => {
    const textModule = compile(
      "function(e,t,n){" +
        'let U={cm:{FAILED:"FAILED"}},eM={b$:"failed"},nx={SENT:"sent"};' +
        'e.exports=(r,F)=>{let o;r.state!==U.cm.FAILED?o=nx[r.state]:F&&(o=eM.b$);return{className:o,"data-flx":"channel.user-message.message-text--2"}}}',
    );
    const textProps = runPatched(pendingFor(messageLogger), textModule);
    assert.equal(textProps(message("1", "hi"), true).className, "sent");
    assert.equal(textProps(message("1", "hi", 1 << 30), true).className, "failed");
  });

  it("doesn't log ignored users, channels, or servers", () => {
    const data = getPluginData(messageLogger.name);
    for (const [key, value] of [
      ["ignoreUsers", "9, author"],
      ["ignoreChannels", "9 c"],
      ["ignoreServers", "g"],
    ]) {
      const { store, channels } = setup();
      data[key] = value;
      store.handleMessageDelete({ channelId: "c", id: "1" });
      assert.equal(channels.current.get("1"), undefined, `${key} skips the message`);
      delete data[key];
    }
    const { store, channels } = setup();
    data.ignoreChannels = "c2";
    store.handleMessageDelete({ channelId: "c", id: "1" });
    assert.equal(messageLogger.isDeleted(channels.current.get("1")), true, "IDs match exactly");
  });

  it("records the previous content when a message is edited", () => {
    const { store, channels } = setup();
    assert.equal(renderPastEdits(channels.current.get("2")), null);
    store.handleMessageUpdate({
      message: { id: "2", channel_id: "c", content: "world!" },
    });
    assert.equal(channels.current.get("2").content, "world!");
    assert.match(JSON.stringify(renderPastEdits(channels.current.get("2"))), /"content":"world"/);
  });

  it("gives deleted messages read-only permissions", () => {
    const permissionsModule = compile(
      "function(e,t,n){const tN={A:{isBlocked:()=>!1}},u={sC:c=>!!c.readOnly};" +
        'function tW(e){return!1}const modal="channel.message-action-utils.request-message-pin.confirm-modal";' +
        "e.exports=function(e,t){let n=!t.guildId,i=tN.A.isBlocked(e.author.id),a=(0,u.sC)(t),o=tW(e);return{canSendMessages:!o&&!a,canEditMessage:!a}}}",
    );
    const permissions = runPatched(pendingFor(messageLogger), permissionsModule);
    const channel = { guildId: "g" };
    assert.deepEqual(permissions(message("1", "hi"), channel), {
      canSendMessages: true,
      canEditMessage: true,
    });
    assert.deepEqual(permissions(message("1", "hi", 1 << 30), channel), {
      canSendMessages: false,
      canEditMessage: false,
    });
    assert.equal(permissions(message("1", "hi"), { readOnly: true }).canSendMessages, false);
  });

  it("keeps only local actions in a deleted message's menu", () => {
    const groupsModule = compile(
      'function(e,t,n){const i={jsx:(t,p)=>p},a={ul:e=>!0},m={},B={reply:"reply",copyMessageId:"message_copy_id",reportMessage:"report_message"},ea=()=>{};' +
        'e.exports=e=>{let l=[{items:[{id:B.reply},{id:B.copyMessageId},{label:"Retry"}]}];' +
        'return(0,a.ul)(e)&&l.push({items:[{id:B.reportMessage,icon:(0,i.jsx)(m.ll,{size:20,"data-flx":"channel.message-action-menu.groups.report-message-icon"}),label:"Report",onClick:ea,danger:!0}]}),l}}',
    );
    const groups = runPatched(pendingFor(messageLogger), groupsModule);
    const ids = (fakeMessage: FakeMessage) =>
      groups(fakeMessage).map((group: any) => group.items.map((item: any) => item.id));
    assert.deepEqual(ids(message("1", "hi")), [
      ["reply", "message_copy_id", undefined],
      ["report_message"],
    ]);
    assert.deepEqual(ids(message("1", "hi", 1 << 30)), [["message_copy_id"], []]);
  });

  it("adds its menu items after the danger group", () => {
    const menuModule = compile(
      'function(e,t,n){const i={jsx:(t,p)=>p,jsxs:(t,p)=>p},x={r:"group"},T={G:"submenu"};' +
        'e.exports=(e,eG,D)=>[eG?(0,i.jsxs)(x.r,{"data-flx":"ui.action-menu.message-context-menu.render-danger-group.menu-group",children:[(0,i.jsx)(T.G,{render:()=>(0,i.jsx)(ee,{reactions:[],channelId:e.channelId,messageId:e.id,' +
        '"data-flx":"ui.action-menu.message-context-menu.render-danger-group.remove-reactions-submenu"}),"data-flx":"ui.action-menu.message-context-menu.render-danger-group.menu-item-submenu"}),eG]}):null,D]}',
    );
    (globalThis as any).Influx.plugins.MessageLogger = {
      renderMenuItems: (fakeMessage: FakeMessage) => `items for ${fakeMessage.id}`,
    };
    const menu = runPatched(pendingFor(messageLogger), menuModule);
    const children = menu(message("1", "hi"), "delete", "stickers");
    assert.equal(children.length, 3);
    assert.equal(children[1], "items for 1");
    assert.equal(children[2], "stickers");
  });
});
