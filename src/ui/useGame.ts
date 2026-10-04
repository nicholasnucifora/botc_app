import { useGameStore } from '../app/gameStore';
import { getScript } from '../data/scripts';

/** The open game, its script, and dispatch. Only use under a screen that has loaded the game. */
export function useGame() {
  const state = useGameStore((s) => s.state);
  const dispatch = useGameStore((s) => s.dispatch);
  if (!state) throw new Error('useGame needs an open game');
  return { state, script: getScript(state.scriptId), dispatch };
}
