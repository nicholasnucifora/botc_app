import { newId } from '../../../app/ids';
import type { RunnerState } from '../../../app/nightRunner';
import { getCharacter } from '../../../data/characters';
import type { GameEvent, StepResult } from '../../../engine/model/events';
import type { GameResult, GameState } from '../../../engine/model/state';
import { nightContext } from '../../../engine/night/brief';
import { applyEvent } from '../../../engine/reducer';
import { allAnswered } from '../../../engine/resolution/decisions';
import { detectWin } from '../../../engine/resolution/wins';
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
  /**
   * Records the step as done (plus any effects before it, and anything that follows from it,
   * like the game ending) and moves to the next one.
   */
  complete: (result: StepResult, effects?: GameEvent[], then?: GameEvent[]) => void;
}

/**
 * Info steps (a number, a token, the grimoire, evil info, "You are"): once it's been shown,
 * record what was shown and move on. Undo comes back to the step to show it again.
 */
export function completeShownStep(env: StepEnv): void {
  const { behaviour, runner, state, ctx } = env;
  if (behaviour?.kind === 'number' && typeof runner.answer === 'number') {
    env.complete({ kind: 'number', value: runner.answer });
  } else if (behaviour?.kind === 'oneOfTwo') {
    const info = state.startingInfo[behaviour.rules.holderId];
    env.complete(
      info
        ? { kind: 'oneOfTwo', shownCharacterId: info.shownCharacterId, playerIds: info.playerIds }
        : { kind: 'done' },
    );
  } else if (behaviour?.kind === 'character' && ctx && typeof runner.answer === 'string') {
    const subject = behaviour.subject(ctx);
    env.complete({
      kind: 'character',
      playerIds: subject ? [subject] : [],
      characterId: runner.answer,
    });
  } else {
    env.complete({ kind: 'done' });
  }
}

/**
 * What confirming a choice step would record: its effects, and whether the game would end
 * (e.g. the Imp's kill leaves 2 alive). Null while a question or answer is still missing.
 */
export function choiceOutcome(env: StepEnv): {
  result: StepResult;
  effects: GameEvent[];
  win: GameResult | null;
} | null {
  const { behaviour, runner, state, ctx, night } = env;
  if (behaviour?.kind !== 'choose' || !ctx) return null;
  const answers = runner.decisions;
  const decisions = behaviour.decisions?.(ctx, runner.choices, answers) ?? [];
  if (!allAnswered(decisions, answers)) return null;
  // A fresh context, so any reminders recorded get their final ids.
  const outcome = behaviour.resolve(
    nightContext(state, night, ctx.actor, newId),
    runner.choices,
    answers,
  );
  const yesNo = typeof runner.answer === 'boolean' ? runner.answer : outcome.yesNo?.truth;
  const character = typeof runner.answer === 'string' ? runner.answer : outcome.character?.truth;
  let result: StepResult;
  if (outcome.yesNo) {
    if (yesNo === null || yesNo === undefined) return null;
    result = { kind: 'yesno', playerIds: runner.choices, value: yesNo };
  } else if (outcome.character) {
    if (!character) return null;
    result = { kind: 'character', playerIds: runner.choices, characterId: character };
  } else {
    result = { kind: 'choice', playerIds: runner.choices };
  }
  const next = outcome.events.reduce(applyEvent, state);
  return { result, effects: outcome.events, win: detectWin(next) };
}

/** Confirms a choice step; if the game is won, it ends straight away. False if not ready. */
export function completeChoiceStep(env: StepEnv): boolean {
  const outcome = choiceOutcome(env);
  if (!outcome) return false;
  env.complete(
    outcome.result,
    outcome.effects,
    outcome.win ? [{ type: 'GameEnded', ...outcome.win }] : [],
  );
  return true;
}

/** "You are the Monk": always the character the player believes they are. */
export function believedTitle(env: StepEnv): string | undefined {
  const id = env.step.characterId;
  return id ? `You are the ${getCharacter(id).name}` : undefined;
}
