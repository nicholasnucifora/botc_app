import type { GameEvent } from '../../model/events';
import { informationStatus } from '../../night/brief';
import { goonTrigger } from '../../night/choice';
import type { GameState, PersonRef, PlayerState } from '../../model/state';
import type { NightBehaviour, NightContext } from '../../night/behaviour';
import { seatedPlayers } from '../../selectors/players';

export type Knave = 'first' | 'second';

export function sameHost(a: PersonRef, b: PersonRef) {
  return a.rosterId && b.rosterId
    ? a.rosterId === b.rosterId
    : a.name.trim().toLowerCase() === b.name.trim().toLowerCase();
}

export function knavesIssue(state: GameState, second = state.knaves?.second) {
  if (!state.storytellerCharacters.includes('knaves')) return null;
  const first = state.storyteller;
  if (!first || !second || sameHost(first, second))
    return 'Knaves needs two different Storytellers. Choose who lies before the deal.';
  const seated = seatedPlayers(state).find((p) => sameHost(first, p) || sameHost(second, p));
  return seated ? `${seated.name} is also seated. Remove their player seat before dealing.` : null;
}

export function knavesPair(state: GameState) {
  if (!state.knaves || !state.storyteller || !state.storytellerCharacters.includes('knaves'))
    return null;
  const { second, liar, switchedAt } = state.knaves;
  const first = state.storyteller;
  return {
    first,
    second,
    liar,
    switchedAt,
    lies: liar === 'first' ? first : second,
    truth: liar === 'first' ? second : first,
  };
}

export function canSwitchKnaves(state: GameState) {
  const phase = state.phase;
  return (
    phase.kind === 'night' &&
    !state.result &&
    knavesPair(state)?.switchedAt === null &&
    !state.completedSteps.some((s) => s.night === phase.night)
  );
}

/** Ask for one speaker only on the information part of an ability. */
export function knavesInfo(step: NightBehaviour | undefined, choices: readonly string[]) {
  if (!step) return false;
  if (step.kind === 'choose') return !!step.givesInfo && choices.length > 0;
  return ['number', 'yesno', 'character', 'players', 'oneOfTwo', 'grimoire', 'show'].includes(
    step.kind,
  );
}

export function nightSpeaker(
  ctx: NightContext,
  step: NightBehaviour | undefined,
  choices: string[],
  speaker: Knave | null | undefined,
  otherRecipient?: string,
  otherSpeaker?: Knave | null,
) {
  if (!knavesPair(ctx.state) || !knavesInfo(step, choices)) return null;
  const drunk = step?.kind === 'choose' && goonTrigger(ctx, choices);
  const instruction = knavesInstruction(ctx.state, speaker, drunk ? { ...ctx, sober: false } : ctx);
  // Both Twins receive the Evil Twin's ability information. Each chooses independently.
  const other = otherRecipient && step?.kind === 'show' ? ctx.state.players[otherRecipient] : null;
  const otherInstruction = other ? knavesInstruction(ctx.state, otherSpeaker, ctx) : null;
  const lie = instruction?.rule === 'lie' || otherInstruction?.rule === 'lie';
  return {
    instruction,
    other,
    otherInstruction,
    waiting: !instruction || !!(other && !otherInstruction),
    manual: lie && (step?.kind === 'show' || step?.kind === 'grimoire'),
    lie,
  };
}

export function daySpeaker(state: GameState, player: PlayerState, speaker: Knave | null) {
  if (!knavesPair(state)) return null;
  return knavesInstruction(state, speaker, informationStatus(state, player));
}

/** Record the chosen speaker and the instruction in force when an answer is actually given. */
export function speakerRecord(
  playerId: string,
  speaker: Knave | null | undefined,
  instruction: ReturnType<typeof knavesInstruction> | undefined,
): GameEvent[] {
  return speaker && instruction
    ? [{ type: 'KnaveAnswered', playerId, speaker, rule: instruction.rule }]
    : [];
}

export function knavesInstruction(
  state: GameState,
  speaker: Knave | null | undefined,
  info: Pick<NightContext, 'sober' | 'trueInfo' | 'falseInfo'>,
) {
  const hosts = knavesPair(state);
  if (!hosts || (speaker !== 'first' && speaker !== 'second')) return null;
  const person = hosts[speaker];
  if (info.trueInfo)
    return { person, rule: 'true', note: 'Their ability must give true information.' } as const;
  if (info.falseInfo)
    return { person, rule: 'false', note: 'The Vortox requires false information.' } as const;
  if (!info.sober)
    return {
      person,
      rule: 'any',
      note: 'They are drunk or poisoned. You may give true or false information.',
    } as const;
  return speaker === hosts.liar
    ? ({ person, rule: 'lie', note: 'Give false information.' } as const)
    : ({ person, rule: 'truth', note: 'Give the normal, correct clue.' } as const);
}
