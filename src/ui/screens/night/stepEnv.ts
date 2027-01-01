import { lunaticDemon } from '../../../engine/selectors/players';
import { grandmotherClue } from '../../../engine/characters/bmr/townsfolk';
import { hiddenIdentities } from '../../../engine/selectors/storyteller';
import type { nightSpeaker } from '../../../engine/characters/storyteller/knaves';
import type { RegistrationOffer } from '../../../engine/characters/storyteller/revolutionary';
import { newId } from '../../../app/ids';
import { noAttack } from '../../../engine/characters/storyteller/toymaker';
import type { RunnerState } from '../../../app/nightRunner';
import { getCharacter } from '../../../data/characters';
import { infoKeyFor } from '../../../engine/characters/tb/oneOfTwo';
import type { GameEvent, StepResult } from '../../../engine/model/events';
import type { GameResult, GameState } from '../../../engine/model/state';
import { nightContext } from '../../../engine/night/brief';
import { choiceDecisions, resolveChoice } from '../../../engine/night/choice';
import { applyEvent } from '../../../engine/reducer';
import { allAnswered } from '../../../engine/resolution/decisions';
import { detectWin } from '../../../engine/resolution/wins';
import type { ChoiceOutcome, NightBehaviour, NightContext } from '../../../engine/night/behaviour';
import type { NightStep } from '../../../engine/night/plan';

/** Everything a step's screens need. */
export interface StepEnv {
  state: GameState;
  night: number;
  step: NightStep;
  runner: RunnerState;
  offerFibbin?: boolean;
  knaves?: ReturnType<typeof nightSpeaker>;
  registrationOffer?: RegistrationOffer | null;
  behaviour: NightBehaviour | undefined;
  /** For character steps: context for the waking player. */
  ctx: NightContext | undefined;
  set: (patch: Partial<RunnerState>) => void;
  /**
   * Records the step as done (plus any effects before it, and anything that follows from it,
   * like the game ending) and moves to the next one. A skipped character step
   * must not attribute an answer to a selected Knave.
   */
  complete: (
    result: StepResult,
    effects?: GameEvent[],
    then?: GameEvent[],
    skipped?: boolean,
  ) => void;
}

/** The shared introduction only. Tor and in-person Knaves clues have separate visits. */
export function sharedTwins({ step, behaviour, state, knaves }: StepEnv) {
  return (
    step.kind === 'character' &&
    step.characterId === 'eviltwin' &&
    behaviour?.kind === 'show' &&
    step.actorIds.length === 2 &&
    !step.otherTwin &&
    !hiddenIdentities(state) &&
    !knaves?.waiting &&
    !knaves?.manual
  );
}

const ids = (answer: RunnerState['answer']): string[] => (Array.isArray(answer) ? answer : []);

/** Use the same checked answer for the preview, handoff and history. */
export function familyClue({ ctx, runner, behaviour }: StepEnv) {
  if (ctx && behaviour?.kind === 'players' && behaviour.showCharacters)
    return grandmotherClue(ctx, ids(runner.answer)[0], runner.subjectId, runner.picked);
}

/**
 * Info steps (a number, a token, a yes or no, players, the grimoire, evil info, "You are"):
 * once it's been shown, record what was shown and move on. Undo comes back to the step to show
 * it again.
 */
export function completeShownStep(env: StepEnv): void {
  const { behaviour, runner, state, ctx, step } = env;
  // A single showing can cover several private visits. Only the Storyteller knows when
  // everyone has seen the Demon, including after they choose to show the card again.
  if (step.kind === 'travellerinfo' && step.actorIds.length > 1 && runner.stage !== 'result') {
    env.set({ stage: 'result' });
    return;
  }
  if (behaviour?.kind === 'number' && typeof runner.answer === 'number') {
    env.complete({ kind: 'number', value: runner.answer });
  } else if (behaviour?.kind === 'yesno' && typeof runner.answer === 'boolean') {
    env.complete({ kind: 'yesno', playerIds: [], value: runner.answer });
  } else if (behaviour?.kind === 'players') {
    if (behaviour.showCharacters) {
      const result = familyClue(env)?.result;
      if (result) env.complete(result);
      else env.set({ stage: 'brief', answer: null, subjectId: undefined, picked: null });
    } else env.complete({ kind: 'players', playerIds: ids(runner.answer) });
  } else if (behaviour?.kind === 'show' && ctx && step.characterId === 'godfather') {
    const card = behaviour.card(ctx, Array.isArray(runner.answer) ? runner.answer : undefined);
    if (card.selection && !card.selection.ready) env.set({ stage: 'brief' });
    else env.complete({ kind: 'pair', playerIds: [], characterIds: card.characters ?? [] });
  } else if (behaviour?.kind === 'fakeDemonInfo') {
    const picked = ids(runner.answer);
    env.complete({
      kind: 'pair',
      playerIds: picked.filter((id) => state.players[id]),
      characterIds: picked.filter((id) => !state.players[id]),
    });
  } else if (behaviour?.kind === 'oneOfTwo' && ctx) {
    const info = state.startingInfo[infoKeyFor(ctx.actor, behaviour.rules.holderId)];
    env.complete(
      info
        ? { kind: 'oneOfTwo', shownCharacterId: info.shownCharacterId, playerIds: info.playerIds }
        : { kind: 'done' },
    );
  } else if (behaviour?.kind === 'gain') {
    const gained = gainOutcome(env);
    if (gained) env.complete(gained.result, gained.outcome.events);
    else env.set({ stage: 'brief' });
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

/** The outcome of the player's choice so far (for previews: decisions may be unanswered). */
export function previewChoice(env: StepEnv): ChoiceOutcome | null {
  const { behaviour, runner, ctx } = env;
  if (behaviour?.kind !== 'choose' || !ctx || runner.declined) return null;
  return resolveChoice(ctx, behaviour, runner.choices, runner.decisions, runner.picked);
}

/** The Storyteller's questions about the player's choice. */
export function choiceQuestions(env: StepEnv) {
  const { behaviour, runner, ctx } = env;
  if (behaviour?.kind !== 'choose' || !ctx || runner.declined) return [];
  return choiceDecisions(ctx, behaviour, runner.choices, runner.decisions, runner.picked);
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
  const { behaviour, runner, state, ctx } = env;
  if (behaviour?.kind !== 'choose' || !ctx) return null;
  if (runner.declined) {
    if (!env.step.toymaker) return { result: { kind: 'declined' }, effects: [], win: null };
    if (!env.step.toymaker.mayPass) return null;
    const outcome = noAttack(env.step, ctx, behaviour, runner.decisions);
    return outcome.ready ? outcome : null;
  }
  const answers = runner.decisions;
  const decisions = choiceDecisions(ctx, behaviour, runner.choices, answers, runner.picked);
  if (!allAnswered(decisions, answers)) return null;
  // Keep the same information rules as the preview. resolveChoice generates fresh ids.
  const outcome = resolveChoice(ctx, behaviour, runner.choices, answers, runner.picked);
  if (env.knaves?.waiting && (outcome.yesNo || outcome.character || outcome.pair || outcome.number))
    return null;
  const yesNo = typeof runner.answer === 'boolean' ? runner.answer : outcome.yesNo?.truth;
  const character = typeof runner.answer === 'string' ? runner.answer : outcome.character?.truth;
  let result: StepResult;
  if (outcome.yesNo) {
    if (yesNo === null || yesNo === undefined) return null;
    result = { kind: 'yesno', playerIds: runner.choices, value: yesNo };
  } else if (outcome.character) {
    if (!character) return null;
    result = { kind: 'character', playerIds: runner.choices, characterId: character };
  } else if (outcome.pair) {
    const pair = ids(runner.answer);
    if (pair.length !== 2) return null;
    result = { kind: 'pair', playerIds: runner.choices, characterIds: pair };
  } else if (outcome.number) {
    const value = typeof runner.answer === 'number' ? runner.answer : outcome.number.truth;
    if (value === null) return null;
    result = { kind: 'number', value, playerIds: runner.choices };
  } else if (behaviour.character) {
    result = { kind: 'picked', playerIds: runner.choices, characterId: runner.picked };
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

/**
 * The Storyteller's own decisions (the Barista): what confirming would record. Null until
 * every question is answered.
 */
export function decideOutcome(
  env: StepEnv,
): { result: StepResult; outcome: ChoiceOutcome; win?: GameResult | null } | null {
  const { behaviour, runner, state, ctx, night } = env;
  if (behaviour?.kind !== 'decide' || !ctx) return null;
  const decisions = behaviour.decisions(ctx, runner.decisions);
  if (!allAnswered(decisions, runner.decisions)) return null;
  const outcome = behaviour.resolve(nightContext(state, night, ctx.actor, newId), runner.decisions);
  // A private decision can end play before a later turn (including a revival).
  const win = detectWin(outcome.events.reduce(applyEvent, state));
  if (behaviour.sequential && !decisions.length) return { result: { kind: 'done' }, outcome, win };
  const changed = outcome.events.find((e) => e.type === 'CharacterChanged');
  if (changed) {
    return {
      result: { kind: 'picked', playerIds: [changed.playerId], characterId: changed.characterId },
      outcome,
      win,
    };
  }
  const playerIds = Object.values(runner.decisions).filter((v) => state.players[v]);
  return { result: { kind: 'choice', playerIds }, outcome, win };
}

/**
 * The ability the Storyteller gives them (the Apprentice): what showing it records. Null until
 * it's picked and any questions that come with it are answered.
 */
export function gainOutcome(env: StepEnv): { result: StepResult; outcome: ChoiceOutcome } | null {
  const { behaviour, runner, state, ctx, night } = env;
  if (behaviour?.kind !== 'gain' || !ctx || !runner.picked) return null;
  const decisions = behaviour.questions(ctx, runner.picked, runner.decisions);
  if (!allAnswered(decisions, runner.decisions)) return null;
  const outcome = behaviour.outcome(
    nightContext(state, night, ctx.actor, newId),
    runner.picked,
    runner.decisions,
  );
  // Nobody was chosen: the Savant's "how many were chosen" doesn't count it.
  return { result: { kind: 'picked', playerIds: [], characterId: runner.picked }, outcome };
}

/** "You are the Monk": the character the player believes they are (or gained). */
export function believedTitle(env: StepEnv): string | undefined {
  const id = env.step.characterId;
  if (hiddenIdentities(env.state) || !id) return undefined;
  const actor = env.ctx?.actor;
  // The Lunatic is told they're the Demon they think they are.
  if (id === 'lunatic' && actor) {
    const shown = lunaticDemon(actor);
    return shown ? `You are the ${getCharacter(shown).name}` : undefined;
  }
  // Woken for someone else's ability (the Demon at the Barber's step): no title.
  if (actor && actor.believedCharacterId !== id && actor.gainedAbility !== id) return undefined;
  if (actor?.gainedAbility === id && actor.believedCharacterId) {
    return `You are the ${getCharacter(actor.believedCharacterId).name} (${getCharacter(id).name} ability)`;
  }
  return `You are the ${getCharacter(id).name}`;
}
