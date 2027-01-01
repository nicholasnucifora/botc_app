import { currentHostId } from './hostSession';

// Local display metadata only. Opening a game must never write to the game or its backup.
const key = () => 'grim-hour.opened.' + currentHostId();
function visits(): [string, number][] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key()) ?? '[]');
    return Array.isArray(value)
      ? value.filter(
          (entry): entry is [string, number] =>
            Array.isArray(entry) &&
            typeof entry[0] === 'string' &&
            typeof entry[1] === 'number' &&
            Number.isFinite(new Date(entry[1]).getTime()),
        )
      : [];
  } catch {
    return [];
  }
}
export function markOpened(id: string) {
  try {
    const other = visits().filter(([game]) => game !== id);
    localStorage.setItem(key(), JSON.stringify([[id, Date.now()], ...other.slice(0, 9)]));
  } catch {
    /* No local preference storage. The card can still show the save time. */
  }
}
export function sessionTime(id: string, updatedAt: string, elsewhere: boolean) {
  const opened = elsewhere ? undefined : visits().find(([game]) => game === id)?.[1];
  const at = new Date(opened ?? updatedAt);
  if (!Number.isFinite(at.getTime())) return undefined;
  const date = at.toLocaleDateString('en-AU', {
    day: 'numeric',
    month: 'short',
    ...(at.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' as const } : {}),
  });
  const time = at.toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' });
  return {
    iso: at.toISOString(),
    label: `${opened === undefined ? 'Updated' : 'Opened'} ${date} · ${time}`,
  };
}
