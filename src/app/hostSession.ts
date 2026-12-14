/**
 * Which host this device is using. Read when the app starts: everything saved belongs to that
 * host, and switching host reloads the app, so one host's things can never leak into another's.
 */
const CURRENT_HOST = 'botc.currentHost';

/** Not using a host: everything stays on this phone, as it did before hosts existed. */
export const LOCAL_HOST = 'local';

const VIEWING = 'botc.viewingOnly';

/**
 * Looking at the current host without its password: its finished games and stats, nothing else,
 * and nothing can be changed. Kept apart from the host's own data on this device.
 */
export function viewingOnly(): boolean {
  try {
    return localStorage.getItem(VIEWING) === '1';
  } catch {
    return false;
  }
}

export function setViewingOnly(on: boolean): void {
  if (on) localStorage.setItem(VIEWING, '1');
  else localStorage.removeItem(VIEWING);
}

export function currentHostId(): string | null {
  try {
    return localStorage.getItem(CURRENT_HOST);
  } catch {
    return null;
  }
}

export function setCurrentHostId(id: string | null): void {
  if (id === null) localStorage.removeItem(CURRENT_HOST);
  else localStorage.setItem(CURRENT_HOST, id);
}

/** Where a host's settings are kept on this device. */
export function settingsKey(hostId: string | null): string {
  return hostId && hostId !== LOCAL_HOST ? `botc.settings.${hostId}` : 'botc.settings';
}

/** Where this device keeps who's storytelling for a host. */
export function storytellerKey(hostId: string | null): string {
  return `botc.storyteller.${hostId ?? LOCAL_HOST}`;
}

/** Who last said they were making bags on this device (never backed up). */
export function meKey(hostId: string | null): string {
  return `botc.me.${hostId ?? LOCAL_HOST}`;
}
