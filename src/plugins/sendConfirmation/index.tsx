import definePlugin from "@api/Plugins";
import { definePluginSettings } from "@api/Settings";
import { Contributor } from "@utils/constants";
import { idListIncludes } from "@utils/idList";
import { Logger } from "@utils/Logger";
import { Components, found, Modals, React, showToast, Stores } from "@webpack/common";

export const HONEYPOT_CHANNEL_IDS: readonly string[] = [
  "1513407003270057984",
  "1545829681800949760",
];
const logger = new Logger("SendConfirmation");

const settings = definePluginSettings({
  blockHoneypotChannels: {
    type: "boolean",
    description: "Block messages to known honeypot channels, even if you confirm sending.",
    default: true,
  },
  confirmChannels: {
    type: "string",
    description: "Require confirmation in these channel IDs, separated by commas or spaces.",
    default: "",
  },
  confirmServers: {
    type: "string",
    description:
      "Require confirmation in every channel of these server IDs, separated by commas or spaces.",
    default: "",
  },
  confirmAll: {
    type: "boolean",
    description: "Require confirmation for every message, including direct messages.",
    default: false,
  },
});

export function sendPolicy(channelId: string): "block" | "confirm" | "allow" {
  if (settings.store.blockHoneypotChannels && HONEYPOT_CHANNEL_IDS.includes(channelId)) {
    return "block";
  }
  const { confirmAll, confirmChannels, confirmServers } = settings.store;
  if (confirmAll || idListIncludes(confirmChannels, channelId)) return "confirm";
  if (!confirmServers) return "allow";
  const serverId = Stores.Channels()?.getChannel(channelId)?.guildId;
  return idListIncludes(confirmServers, serverId) ? "confirm" : "allow";
}

function Confirmation({
  channelId,
  finish,
}: {
  channelId: string;
  finish: (confirmed: boolean) => void;
}) {
  React.useEffect(() => () => finish(false), [finish]);
  const channel = Stores.Channels()?.getChannel(channelId);
  const destination = channel?.name ? `#${channel.name}` : `channel ${channelId}`;
  return (
    <Components.ConfirmModal
      title="Send message?"
      description={`Send this message to ${destination}? Canceling leaves it unsent.`}
      primaryText="Send"
      secondaryText="Cancel"
      onPrimary={() => finish(true)}
      onSecondary={() => finish(false)}
    />
  );
}

export default definePlugin({
  name: "SendConfirmation",
  description:
    "Confirms sends in selected channels and servers, and blocks known honeypot channels.",
  authors: [Contributor.Kairu],
  settings,
  patches: [
    {
      find: "Enqueueing message for channel",
      replacement: [
        {
          match:
            /((?:async )?function \i\((\i),(\i)\)\{[^]{0,400}?)(?=if\(!(\i\.\i)\.consumeLocalSendReservation\(\2,\3\.nonce\)\))/,
          replace: (_, prefix, channel, draft, queue) =>
            `${prefix}if(!(${String(prefix).startsWith("async ") ? "await" : "yield"} $self.authorize(${channel},${draft}.nonce))){${queue}.rejectLocalRateLimitedSend(${channel},${draft}.nonce,${draft}.hasAttachments);return null;}`,
        },
        {
          match: /return (\i\.\i)\.reserveLocalSend\((\i),(\i)\)/,
          replace: "return !$self.blocked($2)&&$1.reserveLocalSend($2,$3)",
        },
      ],
    },
  ],

  blocked(channelId: string): boolean {
    if (sendPolicy(channelId) !== "block") return false;
    showToast("error", "Message blocked: this is a known honeypot channel.");
    return true;
  },

  async authorize(channelId: string, nonce: string): Promise<boolean> {
    if (this.blocked(channelId)) return false;
    if (sendPolicy(channelId) === "allow") return true;
    const accountId = Stores.Users()?.currentUserId;
    const modals = Modals();
    if (!accountId || !modals || !found(Components.ConfirmModal)) {
      showToast("error", "Couldn't open send confirmation. Your message was not sent.");
      return false;
    }
    const key = `influx-send-confirmation:${channelId}:${nonce}`;
    if (Stores.Modal()?.hasModal(key)) return false;
    const confirmed = await new Promise<boolean>((finish) => {
      try {
        modals.pushWithKey(
          modals.modal(() => <Confirmation channelId={channelId} finish={finish} />),
          key,
        );
      } catch (error) {
        finish(false);
        logger.error("Couldn't open send confirmation", error);
        showToast("error", "Couldn't open send confirmation. Your message was not sent.");
      }
    });
    return confirmed && Stores.Users()?.currentUserId === accountId && !this.blocked(channelId);
  },

  stop() {
    Modals()?.popAllByType(Confirmation);
  },
});
