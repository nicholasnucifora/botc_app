import type { RunnerState } from '../../../app/nightRunner';
import { getCharacter } from '../../../data/characters';
import type { GameEvent, StepResult } from '../../../engine/model/events';
import type { GameState } from '../../../engine/model/state';
import type { NightBehaviour, NightContext } from '../../../engine/night/behaviour';
import type { NightStep } from '../../../engine/night/plan';

/** Everything a step's screens need. */
export interface StepEnv {
  state: GameState;
  night: number;
  step: NightStep;
  runner: RunnerState;
  behaviour: NightBehaviour | undefined;
  /** For character steps: context for the waking player. */
  ctx: NightContext | undefined;
  set: (patch: Partial<RunnerState>) => void;
  /** Records the step as done (plus any effects) and moves to the next one. */
  complete: (result: StepResult, effects?: GameEvent[]) => void;
}

/** "You are the Monk": always the character the player believes they are. */
export function believedTitle(env: StepEnv): string | undefined {
  const id = env.step.characterId;
  return id ? `You are the ${getCharacter(id).name}` : undefined;
}
