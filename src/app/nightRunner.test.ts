import { expect, it, vi } from 'vitest';

it('reloads unconfirmed attacks in the locked picker and confirmed ones in locked handback', async () => {
  const { runnerFor } = await import('./nightRunner');
  const base = runnerFor(null, 'table', 2, 'shabaloth');
  try {
    for (const pick of [
      { stage: 'player', choices: [] },
      { stage: 'player', choices: ['isla'] },
      { stage: 'player', choices: ['isla', 'theo'] },
      { stage: 'handback', choices: ['theo', 'isla'] },
    ]) {
      const saved = { ...base, ...pick };
      vi.stubGlobal('localStorage', {
        getItem: (key: string) => (key === 'botc.nightRunner' ? JSON.stringify(saved) : null),
      });
      vi.resetModules();
      const { useRunnerStore } = await import('./nightRunner');
      expect(useRunnerStore.getState().runner).toMatchObject(pick);
    }
  } finally {
    vi.unstubAllGlobals();
    vi.resetModules();
  }
});
