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
  if (settings.ignoreBots && author.bot) return true;
  if (
    idListIncludes(settings.ignoreUsers, author.id) ||
    idListIncludes(settings.ignoreChannels, channelId)
  ) {
    return true;
  }
  if (!settings.ignoreServers) return false;
  return idListIncludes(
    settings.ignoreServers,
    guildId ?? Stores.Channels()?.getChannel(channelId)?.guildId,
  );
}
