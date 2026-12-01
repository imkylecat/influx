import definePlugin from "@api/Plugins";
import { definePluginSettings } from "@api/Settings";
import { ForkAuthor } from "@utils/constants";
import { Stores } from "@webpack/common";
import type { FluxerMessage } from "@webpack/fluxer";

const settings = definePluginSettings({
  modifier: {
    type: "select",
    description: "Key to hold when double-clicking a message.",
    options: [
      { label: "None", value: "none" },
      { label: "Alt", value: "alt" },
      { label: "Ctrl", value: "ctrl" },
      { label: "Shift", value: "shift" },
    ],
    default: "none",
  },
  deleteOnBackspaceClick: {
    type: "boolean",
    description: "Hold Backspace and click one of your messages to delete it immediately.",
    default: false,
  },
});

let backspace = false;
let nativePermissions:
  | ((message: FluxerMessage) => {
      canEditMessage: boolean;
      canSendMessages: boolean;
      canDeleteMessage: boolean;
    } | null)
  | undefined;
let edit: ((message: FluxerMessage) => void) | undefined;
let reply: ((message: FluxerMessage) => void) | undefined;
let canEdit: ((message: FluxerMessage) => boolean) | undefined;
let canReply: ((message: FluxerMessage) => boolean) | undefined;
let deleteMessage:
  | ((message: FluxerMessage, locale: unknown, skipConfirmation: boolean) => void)
  | undefined;

function messageRow(event: MouseEvent): Element | null {
  if (event.button !== 0 || !(event.target instanceof Element)) return null;
  if (
    event.target.closest(
      'a, button, input, textarea, [role="button"], [contenteditable], video, audio',
    )
  ) {
    return null;
  }
  return event.target.closest('[id^="chat-messages-"]');
}

function targetMessage(event: MouseEvent): FluxerMessage | undefined {
  const row = messageRow(event);
  const ids = /^chat-messages-(\d+)-(\d+)$/.exec(row?.id ?? "");
  return ids ? Stores.Messages()?.getMessage(ids[1]!, ids[2]!) : undefined;
}

function onDoubleClick(event: MouseEvent): void {
  const { modifier } = settings.store;
  if (
    backspace ||
    event.altKey !== (modifier === "alt") ||
    event.ctrlKey !== (modifier === "ctrl") ||
    event.shiftKey !== (modifier === "shift") ||
    event.metaKey
  )
    return;
  const message = targetMessage(event);
  if (!message?.author) return;
  const permissions = nativePermissions?.(message);
  const ownMessage = message.author.id === Stores.Users()?.currentUserId;
  if (ownMessage && edit && permissions?.canEditMessage && canEdit?.(message)) {
    edit(message);
  } else if (!ownMessage && reply && permissions?.canSendMessages && canReply?.(message)) {
    reply(message);
  } else return;
  event.preventDefault();
}

function onClick(event: MouseEvent): void {
  if (!backspace || !settings.store.deleteOnBackspaceClick || event.detail > 1) return;
  const message = targetMessage(event);
  if (!message?.author || message.author.id !== Stores.Users()?.currentUserId) return;
  if (!deleteMessage || !nativePermissions?.(message)?.canDeleteMessage) return;
  deleteMessage(message, undefined, true);
  event.preventDefault();
}

function onKeyDown(event: KeyboardEvent): void {
  if (event.key !== "Backspace") return;
  if (
    event.target instanceof Element &&
    event.target.closest("input, textarea, [contenteditable]")
  ) {
    return;
  }
  backspace = true;
}

function onKeyUp(event: KeyboardEvent): void {
  if (event.key === "Backspace") backspace = false;
}

function onBlur(): void {
  backspace = false;
}

export default definePlugin({
  name: "MessageClickActions",
  description: "Double-click a message to edit it or start a reply.",
  // Fluxer port by xBandaku. Original Vencord plugin by V, with Equicord credits
  // for V, Key, ZcraftElite, and omaw.
  // https://github.com/Equicord/Equicord/tree/main/src/plugins/messageClickActions
  authors: [ForkAuthor],
  sourceCredits: [
    {
      label: "Original Vencord plugin by V",
      url: "https://vencord.dev/plugins/MessageClickActions",
    },
    {
      label: "Equicord credits: V, Key, ZcraftElite, and omaw",
      url: "https://github.com/Equicord/Equicord/tree/main/src/plugins/messageClickActions",
    },
  ],
  settings,
  patches: [
    {
      find: "handleFailedMessageDelete:",
      replacement: [
        {
          match:
            /(function (\i)\((\i),(\i)\)\{return \4\?\i\(\3,\4\):\i\(\3\)\})(?=function \i\(\i,\i\)\{let \i=\(0,\i\.\i\)\(\))/,
          replace: "$1;$self.setPermissions($2);",
        },
        {
          match:
            /(?=function (\i)\(\i\)\{\i\.messageSnapshots\|\|[^{}]+\}function (\i)\(\i,\i,\i=!1\)\{[^{}]+\{message:\i,showShiftBypassConfirmationTip:!0\})/,
          replace: "$self.setEditAndDelete($1,$2);",
        },
        {
          match:
            /(?=function (\i)\(\i,\i\)\{var \i;if\(\i\(\i\)\)return;[^{}]+\{authorId:\i\.author\.id,isOwnMessage:)/,
          replace: "$self.setReply($1);",
        },
        {
          match:
            /(?=function (\i)\(\i\)\{return [^{}]{0,160}\.SENT&&\i\.isUserMessage\(\)[^{}]{0,160}\.isBlocked\(\i\.author\.id\)\}function (\i)\(\i\)\{return [^{}]{0,160}\.SENT&&\i\.isUserMessage\(\)[^{}]{0,160}\.isCurrentUserAuthor\(\)&&!\i\.messageSnapshots\})/,
          replace: "$self.setEligibility($2,$1);",
        },
      ],
    },
  ],
  setPermissions(permissions: NonNullable<typeof nativePermissions>) {
    nativePermissions = permissions;
  },
  setEditAndDelete(
    editMessage: NonNullable<typeof edit>,
    nativeDelete: NonNullable<typeof deleteMessage>,
  ) {
    edit = editMessage;
    deleteMessage = nativeDelete;
  },
  setReply(replyMessage: NonNullable<typeof reply>) {
    reply = replyMessage;
  },
  setEligibility(
    editEligible: NonNullable<typeof canEdit>,
    replyEligible: NonNullable<typeof canReply>,
  ) {
    canEdit = editEligible;
    canReply = replyEligible;
  },
  start() {
    document.addEventListener("dblclick", onDoubleClick);
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
  },
  stop() {
    document.removeEventListener("dblclick", onDoubleClick);
    document.removeEventListener("click", onClick);
    document.removeEventListener("keydown", onKeyDown);
    document.removeEventListener("keyup", onKeyUp);
    window.removeEventListener("blur", onBlur);
    backspace = false;
  },
});
