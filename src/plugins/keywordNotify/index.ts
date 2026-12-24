import { onGatewayEvents } from "@api/Gateway";
import definePlugin from "@api/Plugins";
import { definePluginSettings } from "@api/Settings";
import { Contributor } from "@utils/constants";
import { isIgnored } from "@utils/idList";
import { Logger } from "@utils/Logger";
import { Stores } from "@webpack/common";
import type { FluxerMessage, MessageWire } from "@webpack/fluxer";

const logger = new Logger("KeywordNotify");

const settings = definePluginSettings({
  keywords: {
    type: "string",
    description:
      "Words or phrases to watch for, separated by commas. Wrap one in slashes to use a regular expression, for example /colou?r/.",
    default: "",
  },
  wholeWords: {
    type: "boolean",
    description: 'Only match whole words, so "cat" doesn\'t match "category".',
    default: true,
  },
  caseSensitive: {
    type: "boolean",
    description: "Match upper and lower case exactly.",
    default: false,
  },
  highlight: {
    type: "boolean",
    description: "Highlight matching messages in chat the way mentions are highlighted.",
    default: true,
  },
  notify: {
    type: "boolean",
    description:
      "Send a notification for new matching messages in servers. In servers over 250 members, Fluxer only sends new messages for the server you have open.",
    default: true,
  },
  ignoreBots: {
    type: "boolean",
    description: "Ignore messages from bots.",
    default: true,
  },
  ignoreUsers: {
    type: "string",
    description: "Ignore messages from these user IDs, separated by commas or spaces.",
    default: "",
  },
  ignoreChannels: {
    type: "string",
    description: "Ignore messages in these channel IDs, separated by commas or spaces.",
    default: "",
  },
  ignoreServers: {
    type: "string",
    description: "Ignore messages in these server IDs, separated by commas or spaces.",
    default: "",
  },
});

let compiled: { source: string; patterns: RegExp[] } | undefined;

function patterns(): RegExp[] {
  const { keywords, wholeWords, caseSensitive } = settings.store;
  const source = `${keywords}\0${wholeWords}\0${caseSensitive}`;
  if (compiled?.source === source) return compiled.patterns;

  const flags = caseSensitive ? "u" : "iu";
  const list: RegExp[] = [];
  for (const raw of keywords.split(",")) {
    const keyword = raw.trim();
    if (!keyword) continue;
    const regularExpression = /^\/(.+)\/([a-z]*)$/.exec(keyword);
    try {
      if (regularExpression) {
        list.push(new RegExp(regularExpression[1], regularExpression[2] || flags));
      } else {
        const text = RegExp.escape(keyword);
        list.push(
          new RegExp(wholeWords ? `(?<![\\p{L}\\p{N}_])${text}(?![\\p{L}\\p{N}_])` : text, flags),
        );
      }
    } catch {
      logger.warn(`Ignored an invalid pattern: ${keyword}`);
    }
  }
  compiled = { source, patterns: list };
  return list;
}

export function matchesKeywords(content: string | undefined): boolean {
  if (!content) return false;
  return patterns().some((pattern) => {
    pattern.lastIndex = 0;
    return pattern.test(content);
  });
}

async function notify(message: MessageWire): Promise<void> {
  try {
    // Wait for Fluxer to handle the message, so it claims the ones it already notifies about.
    await Promise.resolve();
    const notifications = Stores.Notifications();
    const notification = notifications?.validateNotificationData(message);
    if (!notification || !notifications!.claimNotification(message.id)) return;
    await notifications!.showBackgroundNotification(notification);
  } catch (error) {
    logger.error("Couldn't notify about a message", error);
  }
}

function onMessageCreate(message: MessageWire): void {
  if (!settings.store.notify || !message.guild_id || !matchesKeywords(message.content)) return;
  if (isIgnored(settings.store, message.author, message.channel_id, message.guild_id)) return;
  void notify(message);
}

let stopListening: (() => void) | undefined;

export default definePlugin({
  name: "KeywordNotify",
  description:
    "Notifies you when a message contains words you choose, and highlights those messages in chat.",
  authors: [Contributor.Kairu],
  settings,

  patches: [
    {
      find: '"channel.message.article.alt-click"',
      replacement: {
        match: /(!\i&&)(\i)\.isMentioned\(\)(&&(?:!\(0,\i\.\i\)\(\i\)&&)?\i\.\i)/,
        replace: "$1($2.isMentioned()||$self.isHighlighted($2))$3",
      },
    },
  ],

  isHighlighted(message: FluxerMessage): boolean {
    return (
      settings.store.highlight &&
      message.author.id !== Stores.Users()?.currentUserId &&
      !isIgnored(settings.store, message.author, message.channelId, message.guildId) &&
      matchesKeywords(message.content)
    );
  },

  start() {
    stopListening = onGatewayEvents(this.name, { MESSAGE_CREATE: onMessageCreate });
  },

  stop() {
    stopListening?.();
  },
});
