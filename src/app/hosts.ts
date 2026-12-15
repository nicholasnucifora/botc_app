import Dexie from 'dexie';
import type {
  HostInfo,
  PlayersRequest,
  SyncRequest,
  SyncResponse,
  ViewRequest,
} from '../../server/protocol';
import {
  currentHostId,
  LOCAL_HOST,
  setCurrentHostId,
  setViewingOnly,
  settingsKey,
  storytellerKey,
} from './hostSession';
import type { PlayerMatch } from './legacyMerge';
import { clearSavedNavigation } from './navigation';
import { dbNameFor, LEGACY_DB_NAME, LocalStore } from './persistence/db';
import { ApiError } from './sync';

/**
 * Who's hosting: the people or places running games, each with their own games, players and
 * settings. A device remembers the hosts it's been let into, so the password is only asked for
 * once on each device (and again if it's changed).
 */
export interface KnownHost extends HostInfo {
  /** Proof this device knows the password (not the password itself). Empty when only looking. */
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
  const { id, name, hint } = host;
  localStorage.setItem(
    KNOWN_HOSTS,
    JSON.stringify({ ...readKnown(), [id]: { id, name, hint, key } }),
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

export interface HostDetails {
  name: string;
  password: string;
  hint: string;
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
  details: Partial<HostDetails>,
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

/**
 * Opens a host (reloading the app, so nothing of the last one stays in memory). Moving this
 * phone's older games in means anything that was open carries on where it was.
 */
export async function enterHost(
  host: HostInfo,
  key: string,
  {
    moveLegacyData = false,
    match,
  }: {
    moveLegacyData?: boolean;
    /** It has players already: who's who between them and this phone's (see `planLegacyMove`). */
    match?: PlayerMatch;
  } = {},
): Promise<void> {
  rememberHost(host, key);
  if (moveLegacyData) await moveLegacyDataInto(host.id, match);
  else clearSavedNavigation();
  setViewingOnly(false);
  setCurrentHostId(host.id);
  location.reload();
}

/**
 * Opens a host without its password, just to look: its finished games and stats. Nothing can be
 * changed, and it's remembered so next time it opens straight away.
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

/** Back to "Who's hosting?". */
export function leaveHost(): void {
  setViewingOnly(false);
  setCurrentHostId(null);
  clearSavedNavigation();
  location.reload();
}

/** The password changed: back to "Who's hosting?" to enter the new one. */
export function reenterHost(): void {
  const id = currentHostId();
  if (id) forgetHost(id);
  leaveHost();
}

/**
 * This device forgets the host's password and goes back to "Who's hosting?": opening it again
 * asks for the password (or just to look). What's saved here stays, and anything not backed up
 * yet goes up once it's opened with the password again.
 */
export const logOut = reenterHost;

/** No connection to choose a host with: keep using what's on this phone for now. */
export function stayOnThisPhone(): void {
  setCurrentHostId(LOCAL_HOST);
  location.reload();
}

export interface LegacyData {
  games: number;
  friends: number;
  bags: number;
}

/** What this phone saved before hosts existed, if it hasn't been moved into one yet. */
export async function legacyData(): Promise<LegacyData | null> {
  try {
    if (localStorage.getItem(LEGACY_MOVED) || !(await Dexie.exists(LEGACY_DB_NAME))) return null;
    const legacy = new LocalStore(LEGACY_DB_NAME);
    const counts = await legacy.counts();
    legacy.close();
    return counts.games + counts.friends + counts.bags > 0 ? counts : null;
  } catch {
    return null;
  }
}

export function legacyDataMoved(): boolean {
  try {
    return localStorage.getItem(LEGACY_MOVED) !== null;
  } catch {
    return false;
  }
}

/**
 * Copies this phone's older games, players, bags and settings into a host, ready to back up. A
 * host that has players already (`match`) keeps its settings and its list, with this phone's
 * players matched up with the people on it. The originals stay where they were as a safety net:
 * nothing is ever deleted here.
 */
async function moveLegacyDataInto(hostId: string, match?: PlayerMatch): Promise<void> {
  const legacy = new LocalStore(LEGACY_DB_NAME);
  const target = new LocalStore(dbNameFor(hostId));
  try {
    // "Nick" was the default before hosts.
    const { storytellerName = 'Nick', ...settings } = JSON.parse(
      localStorage.getItem(settingsKey(LOCAL_HOST)) ?? '{}',
    ) as { storytellerName?: string };
    // Who this phone chose from the players list since, if anyone ('' if they were taken off it).
    const chosen = localStorage.getItem(storytellerKey(LOCAL_HOST));
    if (match) {
      const name = chosen === '' ? '' : storytellerName;
      await target.bringFrom(legacy, match, { id: chosen || null, name });
    } else {
      await target.copyFrom(legacy);
      localStorage.setItem(settingsKey(hostId), JSON.stringify(settings));
      await target.saveSettings(settings);
      // Whoever it was stays the Storyteller on this phone.
      const storyteller = chosen ?? (await target.adoptStoryteller(storytellerName));
      if (storyteller !== null) localStorage.setItem(storytellerKey(hostId), storyteller);
    }
    localStorage.setItem(LEGACY_MOVED, hostId);
  } finally {
    legacy.close();
    target.close();
  }
}
