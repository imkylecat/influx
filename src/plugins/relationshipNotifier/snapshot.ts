import { ChannelTypes, RelationshipTypes } from "@webpack/common";
import type { ChannelWire, GuildWire, ReadyPayload, RelationshipWire } from "@webpack/fluxer";

const MAXIMUM_NAMED_MEMBERS = 4;

interface KnownRelationship {
  type: number;
  name: string;
}

export interface Snapshot {
  relationships: Record<string, KnownRelationship>;
  guilds: Record<string, string | null>;
  groups?: Record<string, string | null>;
}

export type Removal =
  | { kind: "friend" | "incomingRequest" | "outgoingRequest"; name: string }
  | { kind: "guild" | "group"; name: string | null };

export function relationshipName(wire: RelationshipWire, fallback?: string): string {
  const username = wire.user?.username;
  const name = wire.nickname || wire.user?.global_name || username;
  if (!name) return fallback ?? `User ${wire.id}`;
  if (!username || name === username) return `@${name}`;
  return `${name} (@${username})`;
}

export function guildName(wire: GuildWire): string | null {
  return wire.properties?.name ?? wire.name ?? null;
}

export const isGroupChat = (wire: ChannelWire): boolean => wire.type === ChannelTypes()?.GROUP_DM;

export function groupName(wire: ChannelWire, accountId: string | null | undefined): string | null {
  const name = wire.name?.trim();
  if (name) return name;
  const members = (wire.recipients ?? [])
    .filter((user) => user.id !== accountId)
    .map((user) => user.global_name || user.username)
    .filter(Boolean);
  if (!members.length || members.length > MAXIMUM_NAMED_MEMBERS) return null;
  return `the group chat with ${members.join(", ")}`;
}

export function snapshotFromReady(ready: ReadyPayload, previous?: Snapshot): Snapshot {
  const relationships: Snapshot["relationships"] = {};
  for (const wire of ready.relationships ?? []) {
    relationships[wire.id] = {
      type: wire.type,
      name: relationshipName(wire, previous?.relationships[wire.id]?.name),
    };
  }
  const guilds: Snapshot["guilds"] = {};
  for (const wire of ready.guilds ?? []) {
    if (wire.visiting) continue;
    guilds[wire.id] = guildName(wire) ?? previous?.guilds[wire.id] ?? null;
  }
  if (!ready.private_channels || !ChannelTypes()) return { relationships, guilds };
  const groups: Record<string, string | null> = {};
  for (const wire of ready.private_channels) {
    if (isGroupChat(wire)) groups[wire.id] = groupName(wire, ready.user?.id);
  }
  return { relationships, guilds, groups };
}

export function relationshipRemoval(known: KnownRelationship): Removal | null {
  const types = RelationshipTypes();
  if (!types) return null;
  switch (known.type) {
    case types.FRIEND:
      return { kind: "friend", name: known.name };
    case types.INCOMING_REQUEST:
      return { kind: "incomingRequest", name: known.name };
    case types.OUTGOING_REQUEST:
      return { kind: "outgoingRequest", name: known.name };
    default:
      return null;
  }
}

export function diffSnapshots(previous: Snapshot, next: Snapshot): Removal[] {
  const removals: Removal[] = [];
  for (const [id, known] of Object.entries(previous.relationships)) {
    if (next.relationships[id]) continue;
    const removal = relationshipRemoval(known);
    if (removal) removals.push(removal);
  }
  for (const [id, name] of Object.entries(previous.guilds)) {
    if (!(id in next.guilds)) removals.push({ kind: "guild", name });
  }
  if (!next.groups) return removals;
  for (const [id, name] of Object.entries(previous.groups ?? {})) {
    if (!(id in next.groups)) removals.push({ kind: "group", name });
  }
  return removals;
}

export function describeRemoval(removal: Removal, whileAway: boolean): string {
  const suffix = whileAway ? " while you were away" : "";
  switch (removal.kind) {
    case "friend":
      return `${removal.name} removed you as a friend${suffix}.`;
    case "incomingRequest":
      return `${removal.name} canceled their friend request${suffix}.`;
    case "outgoingRequest":
      return `${removal.name} declined your friend request${suffix}.`;
    case "guild":
    case "group": {
      const name = removal.name ?? (removal.kind === "guild" ? "a server" : "a group chat");
      return whileAway
        ? `You were removed from ${name} while you were away.`
        : `You're no longer in ${name}.`;
    }
  }
}
