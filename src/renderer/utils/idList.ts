import { Stores } from "../webpack/common";

export const idListIncludes = (list: string, id: string | null | undefined): boolean =>
  id != null && list.split(/[\s,]+/).includes(id);

export function isIgnored(
  settings: {
    ignoreBots: boolean;
    ignoreUsers: string;
    ignoreChannels: string;
    ignoreServers: string;
  },
  author: { id: string; bot?: boolean },
  channelId: string,
  guildId: string | null | undefined,
): boolean {
  const { ignoreBots, ignoreUsers, ignoreChannels, ignoreServers } = settings;
  if (ignoreBots && author.bot) return true;
  if (idListIncludes(ignoreUsers, author.id) || idListIncludes(ignoreChannels, channelId)) {
    return true;
  }
  if (!ignoreServers) return false;
  return idListIncludes(
    ignoreServers,
    guildId ?? Stores.Channels()?.getChannel(channelId)?.guildId,
  );
}
