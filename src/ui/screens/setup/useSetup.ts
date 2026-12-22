import type { GameState } from '../../../engine/model/state';
import { useMemo } from 'react';
import { useGameStore } from '../../../app/gameStore';
import { gameScript } from '../../../engine/setup/bootlegger';
import { validateSetup } from '../../../engine/setup/validate';

/** The open game during setup, with its script and current setup issues. */
export function useSetup(fibbinFor?: string, check?: GameState) {
  const state = useGameStore((s) => s.state);
  const dispatch = useGameStore((s) => s.dispatch);
  if (!state) throw new Error('useSetup needs an open game');
  const script = useMemo(() => gameScript(state), [state]);
  const issues = useMemo(
    () => validateSetup(check ?? state, script, fibbinFor),
    [state, script, fibbinFor, check],
  );
  return { state, script, issues, dispatch };
}
