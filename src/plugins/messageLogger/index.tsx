import { deleteData, getData, setData } from "@api/DataStore";
import definePlugin from "@api/Plugins";
import { definePluginSettings, onSettingsChange } from "@api/Settings";
import { disableStyle, enableStyle } from "@api/Styles";
import { Contributor } from "@utils/constants";
import { idListIncludes } from "@utils/idList";
import { Logger } from "@utils/Logger";
import { Components, findIcon, nativeClasses, React, Stores } from "@webpack/common";
import type {
  FluxerChannelMessages,
  FluxerMessage,
  FluxerMessagesStore,
  MessageWire,
} from "@webpack/fluxer";
import type { ComponentType } from "react";

import { type LoadedWindow, mergeDeleted, type PastEdit, publicUser, readSavedLogs } from "./saved";

import STYLES from "./styles.css" with { type: "text" };

const DELETED_FLAG = 1 << 30;
const MAXIMUM_EDITED_MESSAGES = 2000;
const MAXIMUM_SAVED_DELETED_MESSAGES = 1000;
const SAVE_DELAY_MILLISECONDS = 1_000;
const DATA_KEY = "MessageLogger";
const STYLE_ID = "influx-message-logger";
const logger = new Logger("MessageLogger");

const DELETED_MESSAGE_ACTIONS = new Set([
  "view_reactions",
  "copy_message",
  "message_speak",
  "message_copy_id",
  "debug_message",
]);

const settings = definePluginSettings({
  logDeletes: {
    type: "boolean",
    description: "Keep deleted messages in chat, highlighted in red.",
    default: true,
  },
  logEdits: {
    type: "boolean",
    description: "Show earlier versions of edited messages above the current text.",
    default: true,
  },
  saveLogs: {
    type: "boolean",
    description:
      "Keep deleted messages and edit history after Fluxer restarts. They're saved on this device until you turn this off.",
    default: true,
  },
  ignoreSelf: {
    type: "boolean",
    description: "Don't log your own messages.",
    default: true,
  },
  ignoreBots: {
    type: "boolean",
    description: "Don't log messages from bots.",
    default: false,
  },
  ignoreUsers: {
    type: "string",
    description: "Don't log messages from these user IDs, separated by commas or spaces.",
    default: "",
  },
  ignoreChannels: {
    type: "string",
    description: "Don't log messages in these channel IDs, separated by commas or spaces.",
    default: "",
  },
  ignoreServers: {
    type: "string",
    description: "Don't log messages in these server IDs, separated by commas or spaces.",
    default: "",
  },
});

interface ActionGroup {
  items: { id?: string }[];
}

const editHistory = new Map<string, readonly PastEdit[]>();
const editListeners = new Set<() => void>();
const savedDeleted = new Map<string, MessageWire>();

let saveTimer: ReturnType<typeof setTimeout> | undefined;
let wasSaving = false;

function writeLogs() {
  if (saveTimer === undefined) return;
  clearTimeout(saveTimer);
  saveTimer = undefined;
  void setData(DATA_KEY, { deleted: [...savedDeleted.values()], edits: [...editHistory] });
}

function scheduleSave() {
  if (settings.store.saveLogs) saveTimer ??= setTimeout(writeLogs, SAVE_DELAY_MILLISECONDS);
}

async function loadLogs() {
  const saved = readSavedLogs(await getData(DATA_KEY));
  if (!settings.store.saveLogs) return;
  const logged = { deleted: [...savedDeleted.values()], edits: [...editHistory] };
  savedDeleted.clear();
  editHistory.clear();
  for (const wire of [...saved.deleted, ...logged.deleted]) addSavedDeleted(wire);
  for (const [id, edits] of [...saved.edits, ...logged.edits]) setEdits(id, edits);
}

function onSavingChange() {
  const saving = settings.store.saveLogs;
  if (saving === wasSaving) return;
  wasSaving = saving;
  if (saving) {
    scheduleSave();
    return;
  }
  clearTimeout(saveTimer);
  saveTimer = undefined;
  savedDeleted.clear();
  void deleteData(DATA_KEY);
}

function addSavedDeleted(wire: MessageWire) {
  savedDeleted.delete(wire.id);
  savedDeleted.set(wire.id, wire);
  if (savedDeleted.size > MAXIMUM_SAVED_DELETED_MESSAGES) {
    savedDeleted.delete(savedDeleted.keys().next().value!);
  }
}

function withUsers(
  wire: MessageWire,
  change: <U extends { id: string }>(user: U) => U,
): MessageWire {
  return {
    ...wire,
    author: wire.webhook_id ? wire.author : change(wire.author),
    mentions: wire.mentions?.map(change),
    referenced_message: wire.referenced_message && withUsers(wire.referenced_message, change),
  };
}

function saveDeleted(message: FluxerMessage) {
  if (!settings.store.saveLogs) return;
  try {
    const wire: MessageWire = JSON.parse(JSON.stringify(message.toJSON()));
    delete wire.blocked;
    addSavedDeleted({ ...withUsers(wire, publicUser), flags: message.flags | DELETED_FLAG });
    scheduleSave();
  } catch (error) {
    logger.error("Failed to save a deleted message", error);
  }
}

function withCurrentUsers(wire: MessageWire): MessageWire {
  const users = Stores.Users();
  return withUsers(wire, (user) => {
    const current = users?.getUser(user.id)?.toJSON();
    return current ? publicUser({ ...user, ...current }) : user;
  });
}

function setEdits(id: string, edits: readonly PastEdit[]) {
  editHistory.delete(id);
  if (edits.length) editHistory.set(id, edits);
  if (editHistory.size > MAXIMUM_EDITED_MESSAGES) {
    editHistory.delete(editHistory.keys().next().value!);
  }
  for (const listener of editListeners) listener();
  scheduleSave();
}

function subscribeToEdits(listener: () => void) {
  editListeners.add(listener);
  return () => editListeners.delete(listener);
}

function isIgnored(message: FluxerMessage): boolean {
  if (message.state === "SENDING" || message.state === "FAILED") return true;
  const { ignoreBots, ignoreSelf, ignoreUsers, ignoreChannels, ignoreServers } = settings.store;
  if (ignoreBots && message.author.bot) return true;
  if (ignoreSelf && message.author.id === Stores.Users()?.currentUserId) return true;
  if (
    idListIncludes(ignoreUsers, message.author.id) ||
    idListIncludes(ignoreChannels, message.channelId)
  ) {
    return true;
  }
  if (!ignoreServers) return false;
  const guildId = message.guildId ?? Stores.Channels()?.getChannel(message.channelId)?.guildId;
  return idListIncludes(ignoreServers, guildId);
}

function removeDeletedMessage(message: FluxerMessage) {
  if (savedDeleted.delete(message.id)) scheduleSave();
  const store = Stores.Messages();
  const messages = store?.getCachedMessages(message.channelId);
  if (!store || !messages?.get(message.id)) return;
  store.commitMessages(messages.removeIds([message.id]));
  store.notifyChange();
  if (editHistory.has(message.id)) setEdits(message.id, []);
}

function PastEdits({
  message,
  Markdown,
  options,
}: {
  message: FluxerMessage;
  Markdown: ComponentType<any>;
  options: unknown;
}) {
  const edits = React.useSyncExternalStore(subscribeToEdits, () => editHistory.get(message.id));
  if (!settings.store.logEdits || !edits?.length) return null;
  const pastEditClass = nativeClasses("Message.module__messageSending___");
  const editedClass = nativeClasses("Message.module__editedTimestamp___");
  const label = (
    <span className={nativeClasses("Message.module__editedLabel___")}>(past edit)</span>
  );
  return (
    <>
      {edits.map((edit, index) => (
        <div key={index} className={pastEditClass}>
          <Markdown content={edit.content} options={options} />
          <Components.TimestampWithTooltip date={edit.timestamp} className={editedClass}>
            {label}
          </Components.TimestampWithTooltip>
        </div>
      ))}
    </>
  );
}

let stopWatchingSettings: (() => void) | undefined;

export default definePlugin({
  name: "MessageLogger",
  description: "Keeps deleted messages visible and shows the edit history of messages.",
  authors: [Contributor.Kairu],
  settings,

  patches: [
    {
      find: /handleMessageDeleteBulk\(\i\)\{(?:this\.forgetHeldMessages\(|let \i=\i\.\i\.get\()/,
      replacement: [
        {
          match:
            /handleMessageDelete\((\i)\)\{(?:this\.forgetHeldMessages\(\1\.channelId,\[\1\.id\]\);)?let (\i)=\i\.\i\.get\(\1\.channelId\);/,
          replace: "$&if($self.keepDeleted(this,$2,[$1.id]))return!0;",
        },
        {
          match:
            /handleMessageDeleteBulk\((\i)\)\{(?:this\.forgetHeldMessages\(\1\.channelId,\1\.ids\);)?let (\i)=\i\.\i\.get\(\1\.channelId\);/,
          replace: "$&if($self.keepDeleted(this,$2,$1.ids))return!0;",
        },
        {
          match:
            /handleMessageUpdate\((\i)\)\{let \i=\1\.message\.id,\i=\1\.message\.channel_id,(?:\i=this\.patchDeferredOlderMessages\([^]{0,420}?,)?(\i)=\i\.\i\.get\(\i\);/,
          replace: "$&$self.recordEdit($2,$1.message);",
        },
      ],
    },
    {
      find: /handleMessageDeleteBulk\(\i\)\{(?:this\.forgetHeldMessages\(|let \i=\i\.\i\.get\()/,
      replacement: {
        match:
          /((\i\.\i\.getOrCreate\((\i)\.channelId\))\.applyLoadedWindow\(\{windowMessages:)\3\.messages,|(handleLoadMessagesSuccess\((\i)\)\{let \i,(\i)=\i\.\i\.getOrCreate\(\5\.channelId\)[^;]{0,350};)(?=\i=null!=\5\.reconcileSeeded)/,
        replace: (_, legacyPrefix, legacyStore, legacyWindow, prefix, window, store) =>
          legacyPrefix
            ? `${legacyPrefix}$self.withDeleted(${legacyWindow},${legacyStore}),`
            : `${prefix}${window}=$self.restoreLoadedWindow(${window},${store});`,
      },
    },
    {
      find: '"data-flx-edited":',
      replacement: {
        match: /"data-flx-edited":null!=(\i)\.editedTimestamp\?"true":void 0,/,
        replace: '$&"data-influx-deleted":$self.isDeleted($1)?"true":void 0,',
      },
    },
    {
      find: '"channel.user-message.message-text--2"',
      replacement: {
        match: /(\i)\.state!==\i\.\i\.FAILED\?(\i)=\i\[\1\.state\]:\i&&\(\2=(\i\.\i)\);/,
        replace: "$&$self.isDeleted($1)&&($2=$3);",
      },
    },
    {
      find: '"channel.user-message.render-message-content.safe-markdown"',
      replacement: {
        match:
          /\(0,(\i)\.jsx\)\((\i\.\i),\{content:\i\((\i),\i\),options:(\i),"data-flx":"channel\.user-message\.render-message-content\.safe-markdown"\}\)/,
        replace: "(0,$1.jsx)($self.PastEdits,{message:$3,Markdown:$2,options:$4}),$&",
      },
    },
    {
      find: '"channel.user-message.safe-markdown--2"',
      replacement: {
        match:
          /!(\i)&&(\(0,(\i)\.jsx\)\((\i\.\i),\{content:\i\((\i),\i\),options:(\i),"data-flx":"channel\.user-message\.safe-markdown--2"\}\))/,
        replace: "!$1&&(0,$3.jsx)($self.PastEdits,{message:$5,Markdown:$4,options:$6}),!$1&&$2",
      },
    },
    {
      find: '"channel.message-action-utils.request-message-pin.confirm-modal"',
      replacement: {
        match:
          /(let \i=!(\i)\.guildId,\i=\i\.\i\.isBlocked\((\i)\.author\.id\),\i=)(\(0,\i\.\i\)\(\2\))/,
        replace: "$1$self.isDeleted($3)||$4",
      },
    },
    {
      find: '"channel.message-action-menu.groups.report-message-icon"',
      replacement: {
        match:
          /(\(0,\i\.\i\)\((\i)\)&&(\i)\.push\(\{items:\[\{id:\i\.reportMessage,.{0,250}?\}\]\}\),)\3\}/,
        replace: "$1$self.filterActions($2,$3)}",
      },
    },
    {
      find: '"ui.action-menu.message-context-menu.render-danger-group.menu-group"',
      replacement: {
        match:
          /messageId:(\i)\.id,"data-flx":"ui\.action-menu\.message-context-menu\.render-danger-group\.remove-reactions-submenu".{0,400}?\]\}\):null,/,
        replace: "$&$self.renderMenuItems($1),",
      },
    },
  ],

  keepDeleted(
    store: FluxerMessagesStore,
    messages: FluxerChannelMessages | undefined,
    ids: string[],
  ): boolean {
    if (!settings.store.logDeletes || !messages) return false;
    try {
      let next = messages;
      const dropped: string[] = [];
      let kept = 0;
      for (const id of ids) {
        const message = next.get(id);
        if (!message) continue;
        if (isIgnored(message)) {
          dropped.push(id);
          continue;
        }
        kept++;
        if (!this.isDeleted(message)) {
          next = next.update(id, (current) =>
            current.withUpdates({ flags: current.flags | DELETED_FLAG }),
          );
          saveDeleted(message);
        }
      }
      if (kept === 0) return false;
      if (dropped.length) next = next.removeIds(dropped);
      store.commitMessages(next);
      store.notifyChange();
      return true;
    } catch (error) {
      logger.error("Failed to keep a deleted message", error);
      return false;
    }
  },

  recordEdit(
    messages: FluxerChannelMessages | undefined,
    update: { id: string; content?: string },
  ) {
    if (!settings.store.logEdits || update.content == null) return;
    const message = messages?.get(update.id);
    if (!message || message.content === update.content) return;
    if (isIgnored(message)) return;
    setEdits(message.id, [
      ...(editHistory.get(message.id) ?? []),
      { content: message.content, timestamp: message.editedTimestamp ?? message.timestamp },
    ]);
  },

  restoreLoadedWindow(
    window: LoadedWindow & { jump?: unknown; reconcileSeeded?: { newer: boolean } | null },
    current: FluxerChannelMessages & { ready?: boolean },
  ) {
    const isSeededNewer = current.ready && window.jump == null && window.reconcileSeeded?.newer;
    const messages = this.withDeleted(
      isSeededNewer ? { ...window, isAfter: true } : window,
      current,
    );
    return messages === window.messages ? window : { ...window, messages };
  },

  withDeleted(window: LoadedWindow, current: FluxerChannelMessages): MessageWire[] {
    if (!settings.store.logDeletes || !settings.store.saveLogs) return window.messages;
    try {
      const saved = [...savedDeleted.values()].filter(
        (wire) => wire.channel_id === window.channelId,
      );
      return mergeDeleted(window, saved.map(withCurrentUsers), {
        oldest: current.first()?.id,
        newest: current.last()?.id,
      });
    } catch (error) {
      logger.error("Failed to restore deleted messages", error);
      return window.messages;
    }
  },

  isDeleted(message: FluxerMessage | undefined): boolean {
    return message != null && (message.flags & DELETED_FLAG) !== 0;
  },

  PastEdits,

  filterActions(message: FluxerMessage, groups: ActionGroup[]): ActionGroup[] {
    if (!this.isDeleted(message)) return groups;
    return groups.map((group) => ({
      ...group,
      items: group.items.filter((item) => item.id && DELETED_MESSAGE_ACTIONS.has(item.id)),
    }));
  },

  renderMenuItems(message: FluxerMessage) {
    const HistoryIcon = findIcon("ClockCounterClockwiseIcon");
    const TrashIcon = findIcon("TrashIcon");
    const deleted = this.isDeleted(message);
    const edited = settings.store.logEdits && editHistory.has(message.id);
    if (!deleted && !edited) return null;
    return (
      <Components.MenuGroup>
        {edited && (
          <Components.MenuItem
            icon={HistoryIcon && <HistoryIcon size="1rem" weight="fill" />}
            onClick={() => setEdits(message.id, [])}
          >
            Clear edit history
          </Components.MenuItem>
        )}
        {deleted && (
          <Components.MenuItem
            danger
            icon={TrashIcon && <TrashIcon size="1rem" weight="fill" />}
            onClick={() => removeDeletedMessage(message)}
          >
            Remove deleted message
          </Components.MenuItem>
        )}
      </Components.MenuGroup>
    );
  },

  start() {
    enableStyle(STYLE_ID, STYLES);
    window.addEventListener("pagehide", writeLogs);
    wasSaving = settings.store.saveLogs;
    stopWatchingSettings = onSettingsChange(onSavingChange);
    if (wasSaving) void loadLogs();
    else void deleteData(DATA_KEY);
  },

  stop() {
    disableStyle(STYLE_ID);
    window.removeEventListener("pagehide", writeLogs);
    stopWatchingSettings?.();
    writeLogs();
  },
});
