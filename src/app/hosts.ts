import Dexie from 'dexie';
import type {
  HostInfo,
  PlayersRequest,
  SyncRequest,
  SyncResponse,
  ViewRequest,
} from '../../server/protocol';
import { currentHostId, LOCAL_HOST, setCurrentHostId, setViewingOnly } from './hostSession';
import { clearSavedNavigation } from './navigation';
import { LEGACY_DB_NAME, LocalStore } from './persistence/db';
import { ApiError } from './sync';

/**
 * Who's hosting: the people or places running games, each with their own games, players and
 * settings. A device remembers the hosts it's been let into, so the password is only asked for
 * once on each device (and again if it's changed).
 */
export interface KnownHost extends HostInfo {
  /** Management or open Storyteller key. Empty for a player. */
  key: string;
  /** Only looking: this device doesn't know the password. */
  viewOnly?: boolean;
}

const KNOWN_HOSTS = 'botc.knownHosts';
const LEGACY_MOVED = 'botc.legacyMovedTo';

function readKnown(): Record<string, KnownHost> {
  try {
    return (JSON.parse(localStorage.getItem(KNOWN_HOSTS) ?? '{}') ?? {}) as Record<
      string,
      KnownHost
    >;
  } catch {
    return {};
  }
}

export function knownHosts(): KnownHost[] {
  return Object.values(readKnown()).sort((a, b) => a.name.localeCompare(b.name));
}

export function knownHost(id: string): KnownHost | undefined {
  return readKnown()[id];
}

export function rememberHost(host: HostInfo, key: string): void {
  const { id, name, hint, open } = host;
  // When there is no password, the creator browser is the only way to add one.
  // Keep this grant separate from the active session, scoped to this one location.
  if (open && !hint && key && !isOpenKey(key)) localStorage.setItem(ownerGrant(id), key);
  if (!open) localStorage.removeItem(ownerGrant(id));
  localStorage.setItem(
    KNOWN_HOSTS,
    JSON.stringify({ ...readKnown(), [id]: { id, name, hint, ...(open && { open }), key } }),
  );
}

function forgetHost(id: string): void {
  const known = readKnown();
  delete known[id];
  localStorage.setItem(KNOWN_HOSTS, JSON.stringify(known));
}

/** The host this device is using. Null when choosing one, or on "this phone only". */
export function currentHost(): KnownHost | null {
  const id = currentHostId();
  return id && id !== LOCAL_HOST ? (knownHost(id) ?? null) : null;
}

async function call<T>(
  path: string,
  { method = 'GET', body, key }: { method?: string; body?: unknown; key?: string } = {},
): Promise<T> {
  const res = await fetch(`${import.meta.env.BASE_URL}api/${path}`, {
    method,
    headers: {
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
      ...(key && { Authorization: `Bearer ${key}` }),
    },
    ...(body !== undefined && { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(30_000),
  });
  const reply = (await res.json().catch(() => null)) as { error?: string } | null;
  if (!res.ok) throw new ApiError(res.status, reply?.error ?? 'Something went wrong.');
  return reply as T;
}

export async function fetchHosts(): Promise<HostInfo[]> {
  return (await call<{ hosts: HostInfo[] }>('hosts')).hosts;
}

export type HostDetails = { name: string } & (
  { open: true } | { open?: false; password: string; hint: string }
);

const ownerGrant = (id: string) => 'grim-hour.creator.' + id;
export const isOpenKey = (key: string) => key.startsWith('open-');

/** A passwordless session never unlocks a protected location, even from a saved list. */
export function savedAccess(host: HostInfo) {
  const key = knownHost(host.id)?.key;
  return typeof key === 'string' && key && (host.open || !isOpenKey(key)) ? key : undefined;
}

export async function joinOpenHost(host: HostInfo): Promise<string> {
  if (!host.open) throw new Error('This location needs a password.');
  const creator = !host.hint && localStorage.getItem(ownerGrant(host.id));
  if (creator) return creator;
  const saved = savedAccess(host);
  if (saved && (!isOpenKey(saved) || !navigator.onLine)) return saved;
  const { key } = await call<{ key: string }>(`hosts/${host.id}/unlock`, {
    method: 'POST',
    body: { open: true },
  });
  return key;
}

export function createHost(details: HostDetails): Promise<{ host: HostInfo; key: string }> {
  return call('hosts', { method: 'POST', body: details });
}

export async function unlockHost(id: string, password: string): Promise<string> {
  const { key } = await call<{ key: string }>(`hosts/${id}/unlock`, {
    method: 'POST',
    body: { password },
  });
  return key;
}

/** Changes a host's name, reminder or password. A new password locks out its other devices. */
export function updateHost(
  id: string,
  key: string,
  details: { name?: string; open?: boolean; hint?: string; password?: string },
): Promise<{ host: HostInfo; key: string }> {
  return call(`hosts/${id}`, { method: 'PATCH', body: details, key });
}

export function sendSync(id: string, key: string, request: SyncRequest): Promise<SyncResponse> {
  return call(`hosts/${id}/sync`, { method: 'POST', body: request, key });
}

/** What anyone may see of a host without its password (finished games and the players). */
export function fetchView(id: string, since: number): Promise<SyncResponse> {
  const body: ViewRequest = { since };
  return call(`hosts/${id}/view`, { method: 'POST', body });
}

/** Without the password: who's coming and players' photos (the server takes nothing else). */
export function sendPlayers(id: string, request: PlayersRequest): Promise<{ saved: number }> {
  return call(`hosts/${id}/players`, { method: 'POST', body: request });
}

/** Opening a location never imports data from this device or any other location. */
export function enterHost(host: HostInfo, key: string): void {
  rememberHost(host, key);
  clearSavedNavigation();
  setViewingOnly(false);
  setCurrentHostId(host.id);
  location.reload();
}

/**
 * Open the public roster, finished games and stats. A guest can change attendance and photos.
 * Keep the session on reload, but offer both roles again from the location picker.
 */
export function viewHost(host: HostInfo): void {
  if (!knownHost(host.id)?.key) {
    localStorage.setItem(
      KNOWN_HOSTS,
      JSON.stringify({ ...readKnown(), [host.id]: { ...host, key: '', viewOnly: true } }),
    );
  }
  clearSavedNavigation();
  setViewingOnly(true);
  setCurrentHostId(host.id);
  location.reload();
}

/** Back to the location picker. */
export function leaveHost(): void {
  setViewingOnly(false);
  setCurrentHostId(null);
  clearSavedNavigation();
  location.reload();
}

/** Return to the location picker after a password change. */
export function reenterHost(): void {
  const id = currentHostId();
  if (id) forgetHost(id);
  leaveHost();
}

/**
 * This device forgets access to this location. On returning, choose a role again.
 * Saved games stay on this device, and anything not backed up
 * yet goes up once it's opened with the password again.
 */
export const logOut = reenterHost;

/** The device-only collection stays accessible even when connected. */
export function stayOnThisPhone(): void {
  clearSavedNavigation();
  setViewingOnly(false);
  setCurrentHostId(LOCAL_HOST);
  location.reload();
}

/** Older versions kept a safety copy after an import. Don't reopen that as a second collection. */
export function deviceDataAlreadyCopied(): boolean {
  try {
    return localStorage.getItem(LEGACY_MOVED) !== null;
  } catch {
    return false;
  }
}

/** Only check for the presence of local data. The picker never needs anyone's name or photo. */
export async function hasDeviceData(): Promise<boolean> {
  try {
    if (deviceDataAlreadyCopied() || !(await Dexie.exists(LEGACY_DB_NAME))) return false;
    const local = new LocalStore(LEGACY_DB_NAME);
    try {
      const { games, friends, bags } = await local.counts();
      return games + friends + bags > 0 || (await local.listScripts()).length > 0;
    } finally {
      local.close();
    }
  } catch {
    return false;
  }
}
