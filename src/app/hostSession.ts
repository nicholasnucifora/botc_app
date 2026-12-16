/**
 * Which host this device is using. Read when the app starts: everything saved belongs to that
 * host, and switching host reloads the app, so one host's things can never leak into another's.
 */
const CURRENT_HOST = 'botc.currentHost';

/** Not using a host: everything stays on this phone, as it did before hosts existed. */
export const LOCAL_HOST = 'local';

const VIEWING = 'botc.viewingOnly';

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

// The database and backup belong to the location opened at startup. Keep the UI and
// guest restrictions with them even when another tab changes the next location to open.
const opened = read(CURRENT_HOST);
const guest = read(VIEWING) === '1';

export function viewingOnly(): boolean {
  return guest;
}

/** Only the tab with the selected location and access level can save where to resume. */
export function isSelectedSession(): boolean {
  return opened === read(CURRENT_HOST) && guest === (read(VIEWING) === '1');
}

export function setViewingOnly(on: boolean): void {
  if (on) localStorage.setItem(VIEWING, '1');
  else localStorage.removeItem(VIEWING);
}

export function currentHostId(): string | null {
  return opened;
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
