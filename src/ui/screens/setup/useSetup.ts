import { useMemo } from 'react';
import { useGameStore } from '../../../app/gameStore';
import { getScript } from '../../../data/scripts';
import { validateSetup } from '../../../engine/setup/validate';

/** The open game during setup, with its script and current setup issues. */
export function useSetup(fibbinFor?: string) {
  const state = useGameStore((s) => s.state);
  const dispatch = useGameStore((s) => s.dispatch);
  if (!state) throw new Error('useSetup needs an open game');
  const script = getScript(state.scriptId);
  const issues = useMemo(() => validateSetup(state, script, fibbinFor), [state, script, fibbinFor]);
  return { state, script, issues, dispatch };
}
