import { describe, expect, it } from 'vitest';
import { backupMessage } from './sync';

describe('what the home screen says about backing up', () => {
  it('only warns when something is actually waiting to back up', () => {
    const offline = { state: 'offline', lastSyncedAt: 1 } as const;
    expect(backupMessage({ ...offline, pending: 0 })).toBe(
      "Can't check for changes right now. Everything here is backed up.",
    );
    expect(backupMessage({ ...offline, pending: 2 })).toBe(
      "Saved on this device. It'll back up once you're online.",
    );
    const error = { state: 'error', lastSyncedAt: 1 } as const;
    expect(backupMessage({ ...error, pending: 0 })).toBe(
      "Can't check for changes right now. Everything here is backed up.",
    );
    expect(backupMessage({ ...error, pending: 2 })).toBe(
      "Couldn't back up just now. It's all saved on this device, and it'll keep trying.",
    );
  });

  it('says when it is still working', () => {
    expect(backupMessage({ state: 'syncing', lastSyncedAt: null, pending: 3 })).toBe('Backing up…');
    expect(backupMessage({ state: 'syncing', lastSyncedAt: 1, pending: 3 })).toBe('Backing up…');
    expect(backupMessage({ state: 'syncing', lastSyncedAt: null, pending: 0 })).toBe(
      'Checking for new games…',
    );
  });

  it("doesn't flicker while checking for changes when everything's already backed up", () => {
    expect(backupMessage({ state: 'syncing', lastSyncedAt: 1, pending: 0 })).toBe(
      '✓ Backed up online',
    );
    expect(backupMessage({ state: 'idle', lastSyncedAt: 1, pending: 0 })).toBe(
      '✓ Backed up online',
    );
  });
});
