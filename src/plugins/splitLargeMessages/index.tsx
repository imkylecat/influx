import { onGatewayEvents } from "@api/Gateway";
import definePlugin from "@api/Plugins";
import { Contributor } from "@utils/constants";
import { showToast, Stores } from "@webpack/common";

type SendMessage = (content: string, ...rest: unknown[]) => boolean;

interface PendingMessages {
  send: SendMessage;
  remaining: string[];
  timeout: ReturnType<typeof setTimeout>;
}

const SEND_TIMEOUT = 30_000;

const pending = new Map<string, PendingMessages>();
const wrappedSends = new WeakMap<SendMessage, SendMessage>();
let stopListening: (() => void) | undefined;

export function splitMessage(content: string, limit: number): string[] {
  const messages: string[] = [];
  while (content.length > limit) {
    let boundary = limit;
    if (
      /[\uD800-\uDBFF]/.test(content[boundary - 1]!) &&
      /[\uDC00-\uDFFF]/.test(content[boundary]!)
    ) {
      boundary--;
    }
    const lastSpace = [...content.slice(0, boundary).matchAll(/\s+/g)].at(-1);
    if (lastSpace && lastSpace.index >= boundary / 2) {
      boundary = lastSpace.index + lastSpace[0].length;
    }
    messages.push(content.slice(0, boundary));
    content = content.slice(boundary);
  }
  if (content) messages.push(content);
  return messages;
}

function cancel(channelId: string): void {
  clearTimeout(pending.get(channelId)?.timeout);
  pending.delete(channelId);
}

function sendAfterNext(channelId: string, send: SendMessage, remaining: string[]): void {
  cancel(channelId);
  pending.set(channelId, {
    send,
    remaining,
    timeout: setTimeout(() => {
      pending.delete(channelId);
      showToast("error", "Could not send the rest of your message.");
    }, SEND_TIMEOUT),
  });
}

function onMessageCreate(message: { channel_id: string; author?: { id: string } }): void {
  const next = pending.get(message.channel_id);
  if (!next || message.author?.id !== Stores.Users()?.currentUserId) return;
  cancel(message.channel_id);
  const [content, ...remaining] = next.remaining;
  setTimeout(() => {
    if (!next.send(content!)) {
      showToast("error", "Could not send the rest of your message.");
      return;
    }
    if (remaining.length > 0) sendAfterNext(message.channel_id, next.send, remaining);
  });
}

export default definePlugin({
  name: "SplitLargeMessages",
  description: "Sends long messages in several parts instead of blocking them.",
  authors: [Contributor.xPandaku, Contributor.Kairu],

  patches: [
    {
      find: '"channel.lexical-channel-textarea-content.message-character-counter"',
      replacement: [
        {
          match: /isOverCharacterLimit:\i(?=,hasMessageContent:)/,
          replace: "isOverCharacterLimit:!1",
        },
        {
          match:
            /(\}\(\{channel:\i,attachmentKey:\i,handleRef:\i,editableRef:\i,isFocused:\i,maxMessageLength:)\i/,
          replace: "$11/0",
        },
      ],
    },
    {
      find: /return\{sendMessage:\i,sendOptimisticMessage:/,
      replacement: {
        match:
          /(\(\{accountKey:\i,channel:(\i),referencedMessage:\i,replyingMessage:\i\}\)=>\{.{0,3000}?return\{sendMessage:)(\i)(?=,sendOptimisticMessage:)/,
        replace: "$1$self.splitSend($3,$2?.id)",
      },
    },
  ],

  splitSend(send: SendMessage, channelId: string | undefined): SendMessage {
    if (!channelId) return send;
    let wrapped = wrappedSends.get(send);
    if (!wrapped) {
      wrapped = (content, ...rest) => {
        const limit = Stores.Limits()?.getMaxMessageLength();
        if (!limit || content.length <= limit) return send(content, ...rest);
        const [first, ...remaining] = splitMessage(content, limit);
        if (!send(first!, ...rest)) return false;
        sendAfterNext(channelId, send, remaining);
        return true;
      };
      wrappedSends.set(send, wrapped);
    }
    return wrapped;
  },

  start() {
    stopListening = onGatewayEvents(this.name, { MESSAGE_CREATE: onMessageCreate });
  },

  stop() {
    stopListening?.();
    for (const channelId of pending.keys()) cancel(channelId);
  },
});
