/** What the app and the server say to each other. Shared by both sides. */

export type DocKind = 'game' | 'friend' | 'bag' | 'script' | 'settings';
export const DOC_KINDS: readonly DocKind[] = ['game', 'friend', 'bag', 'script', 'settings'];

/** A person or place running games. Anyone using the site can see these. */
export interface HostInfo {
  id: string;
  name: string;
  /** A reminder question for a forgotten password. */
  hint: string;
  /** Omitted on protected locations and in older clients. */
  open?: boolean;
}

/** One saved thing, as JSON text that the server stores without looking inside. */
export interface SyncDoc {
  /** First save of a new setup. Only accept it if this location is free. */
  starting?: boolean;
  kind: DocKind;
  id: string;
  /** When it last changed (ISO time). The latest change wins. */
  updatedAt: string;
  deleted: boolean;
  /** Null once it's deleted. */
  data: string | null;
}

export interface SyncRequest {
  /** Which device is asking: it isn't sent its own changes back. */
  device: string;
  /** The `cursor` from its last sync: it wants what's changed since. */
  since: number;
  /** What's changed on this device. */
  changes: SyncDoc[];
}

/**
 * Looking at a host without its password: what's changed since `cursor`, but only what anyone
 * may see (finished games and the players list). The answer is a SyncResponse.
 */
export interface ViewRequest {
  since: number;
}

/**
 * Without the password, someone can still say who's coming and change a player's photo: these
 * are players from their phone (friend documents), and only `active` and `photo` are taken from
 * them, for players already on the list.
 */
export interface PlayersRequest {
  device: string;
  changes: SyncDoc[];
}

export interface SyncResponse {
  cursor: number;
  /** There's more to fetch: sync again straight away. */
  hasMore: boolean;
  changes: SyncDoc[];
  /** A different game was already running when a new setup arrived. */
  blockedStarts?: string[];
  /** Too big to store. */
  rejected: Array<{ kind: DocKind; id: string }>;
}

/** Cloudflare's free plan allows 50 database queries per request, and little CPU time. */
export const MAX_DOCS_PER_SYNC = 20;
export const MAX_CHARS_PER_SYNC = 1_000_000;
/** Cloudflare's database limit is 2 MB a row; this leaves room for characters of several bytes. */
export const MAX_DOC_CHARS = 1_500_000;
export const PULL_PAGE_SIZE = 10;
