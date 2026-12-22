import { useMemo } from 'react';
import { useGameStore } from '../app/gameStore';
import { gameScript } from '../engine/setup/bootlegger';

/** The open game, its script, and dispatch. Only use under a screen that has loaded the game. */
export function useGame() {
  const state = useGameStore((s) => s.state);
  const dispatch = useGameStore((s) => s.dispatch);
  if (!state) throw new Error('useGame needs an open game');
  const script = useMemo(() => gameScript(state), [state]);
  return { state, script, dispatch };
}
