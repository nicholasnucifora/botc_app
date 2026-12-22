import { characterChoices } from '../../night/characterInfo';
import { infoKeyFor } from '../tb/oneOfTwo';
import { getCharacter, findCharacter } from '../../../data/characters';
import type { NightBehaviour, NightContext } from '../../night/behaviour';
import { abilityOf } from '../../selectors/status';
import type { GameState, PlayerState } from '../../model/state';
import type { GameEvent, RevolutionaryRegistration, StepResult } from '../../model/events';
import type { Alignment } from '../../model/types';
import { alignmentOf, playerLabel, isTraveller } from '../../selectors/players';
import { hasStorytellerCharacter } from '../../selectors/storyteller';
import { hasLeft } from '../../day/nominations';
import { spiritOfIvory } from './spiritOfIvory';
import type { Answers, Decision } from '../../resolution/decisions';

export function revolutionaryPair(state: GameState) {
  return hasStorytellerCharacter(state, 'revolutionary') ? state.revolutionaries : null;
}

/** Support follows the original people, even after death or a seat swap. */
export function presentPair(state: GameState) {
  const pair = revolutionaryPair(state);
  return pair && !state.result && pair.every((id) => !hasLeft(state, id)) ? pair : null;
}

/** A helper is never added to a step's actors or counted as waking for their own ability. */
export function revolutionaryHelper(state: GameState, actorIds: readonly string[]) {
  const pair = presentPair(state);
  if (!pair || !state.revolutionaryWakeTogether) return null;
  const actorId = pair.find((id) => actorIds.includes(id));
  const helperId = pair.find((id) => !actorIds.includes(id));
  return actorId && helperId ? { actorId, helperId } : null;
}

export function adjacentSeats(state: GameState, a: string, b: string) {
  const x = state.seats.indexOf(a),
    y = state.seats.indexOf(b);
  return (
    x >= 0 &&
    y >= 0 &&
    x !== y &&
    (Math.abs(x - y) === 1 || Math.abs(x - y) === state.seats.length - 1)
  );
}

export function sameTeam(state: GameState, a: string, b: string) {
  const first = state.players[a],
    second = state.players[b];
  return (
    !!first && !!second && alignmentOf(first) !== null && alignmentOf(first) === alignmentOf(second)
  );
}

/** Older games may already have announced the pair at the table. Record that pair once. */
export function canPair(state: GameState, a: string, b: string) {
  if (
    !hasStorytellerCharacter(state, 'revolutionary') ||
    state.result ||
    !adjacentSeats(state, a, b)
  )
    return false;
  return (
    state.phase.kind === 'setup' ||
    (!state.revolutionaries && sameTeam(state, a, b) && !hasLeft(state, a) && !hasLeft(state, b))
  );
}
export function revolutionaryProblem(state: GameState, beforeDraw = false) {
  if (!hasStorytellerCharacter(state, 'revolutionary') || state.phase.kind !== 'setup') return null;
  const pair = revolutionaryPair(state);
  if (!pair)
    return 'Choose and announce two consenting neighbours for the Revolutionary before dealing.';
  if (!adjacentSeats(state, ...pair))
    return 'The Revolutionary pair must sit together before play. Check the seats or choose the pair again.';
  if (!state.handedOut && !state.revolutionaryDraw)
    return 'Choose Random, Good or Evil for the Revolutionary pair before dealing.';
  if (!beforeDraw && !sameTeam(state, ...pair))
    return 'The Revolutionary pair must be on the same team. Check their roles and Traveller alignments.';
  if (
    !beforeDraw &&
    state.revolutionaryDraw &&
    state.revolutionaryDraw !== 'random' &&
    alignmentOf(state.players[pair[0]]!) !== state.revolutionaryDraw
  )
    return `You chose both ${state.revolutionaryDraw}. Check the pair’s roles and Traveller alignments.`;
  return null;
}

export function mayRegister(state: GameState, id: string) {
  return (
    !state.result &&
    state.phase.kind !== 'setup' &&
    !state.revolutionaryUse &&
    !!revolutionaryPair(state)?.includes(id) &&
    !hasLeft(state, id)
  );
}

export function validRegistration(state: GameState, use: RevolutionaryRegistration) {
  const p = state.players[use.playerId];
  if (!p || !mayRegister(state, use.playerId) || (!use.characterId && !use.alignment)) return false;
  const as = use.characterId ? findCharacter(use.characterId) : null;
  if (
    use.characterId &&
    (!as || as.team === 'fabled' || as.team === 'loric' || p.characterId === use.characterId)
  )
    return false;
  return !use.alignment || use.alignment !== alignmentOf(p);
}

/** An ability that would move either partner must affect both or fail. Count simultaneous
 * exchanges (Snake Charmer) before checking the Spirit of Ivory cap. */
export function revolutionaryChange(
  state: GameState,
  target: PlayerState,
  side: Alignment,
  answers: Answers,
  exchange?: PlayerState,
) {
  const pair = revolutionaryPair(state);
  if (!pair?.includes(target.id) || alignmentOf(target) === side) return null;
  const otherId = pair.find((id) => id !== target.id)!;
  const other = state.players[otherId];
  if (!other || hasLeft(state, otherId)) return null;
  const names = pair.map((id) => playerLabel(state, id)).join(' and ');
  const ivory = spiritOfIvory(state);
  const extra = [target, other].filter((p) => !isTraveller(p) && alignmentOf(p) !== side).length;
  const freed = exchange && !isTraveller(exchange) && alignmentOf(exchange) === 'evil' ? 1 : 0;
  const blocked = side === 'evil' && ivory && ivory.evil + extra - freed > ivory.limit;
  const decision: Decision = {
    id: 'revolutionary',
    question: blocked
      ? 'Spirit of Ivory prevents both Revolutionaries turning evil.'
      : `Revolutionary · Would you like ${names} to turn ${side} together?`,
    options: [
      { value: 'stop', label: 'The ability has no effect' },
      ...(!blocked ? [{ value: 'both', label: 'Change both teams together' }] : []),
    ],
  };
  const change = !blocked && answers.revolutionary === 'both';
  const events: GameEvent[] = change
    ? [{ type: 'AlignmentChanged', playerId: other.id, alignment: side, cause: 'revolutionary' }]
    : answers.revolutionary === 'stop'
      ? [
          {
            type: 'TeamChangeBlocked',
            source: blocked ? 'spiritofivory' : 'revolutionary',
            playerIds: [...pair],
          },
        ]
      : [];
  const text = change
    ? `Revolutionary · ${names} both turn ${side}. Tell each of them privately.`
    : 'Revolutionary · The ability has no effect. Both keep their team.';
  return { decision, change, events, text };
}

/** The Slayer and Virgin only care about one character type. Let the Storyteller
 * pick a token that reverses that check, or keep the ordinary registration rules. */
export function dayRegistration(
  state: GameState,
  player: PlayerState,
  team: 'demon' | 'townsfolk',
  answers: Answers,
) {
  const decisions: Decision[] = [];
  const actual = !!player.characterId && getCharacter(player.characterId).team === team;
  let use: RevolutionaryRegistration | null = null;
  if (mayRegister(state, player.id)) {
    const tokens = characterChoices(state)
      .map(getCharacter)
      .filter((c) => (c.team === team) !== actual);
    const name = playerLabel(state, player.id);
    if (tokens.length)
      decisions.push({
        id: 'revolutionary',
        question: `How does ${name} register for this check?`,
        options: [
          { value: 'normal', label: 'Use normal registration' },
          {
            value: 'use',
            label: `Use Revolutionary · Count ${name} as ${actual ? 'something other than ' : ''}${team === 'demon' ? 'a Demon' : 'a Townsfolk'}`,
          },
        ],
      });
    if (tokens.length && answers.revolutionary === 'use') {
      decisions.push({
        id: 'registerToken',
        question: 'Which character should they register as?',
        pick: 'character',
        options: tokens.map((c) => ({ value: c.id, label: c.name })),
      });
      const pick = tokens.find((c) => c.id === answers.registerToken);
      if (pick)
        use = {
          type: 'RevolutionaryRegistered',
          playerId: player.id,
          characterId: pick.id,
          alignment: null,
        };
    }
  }
  return { decisions, use, counts: !actual };
}

/** Only the information calculation sees this view. Never use it for deaths, wins, or dealing. */
export function registeredView(state: GameState, use: RevolutionaryRegistration) {
  if (!validRegistration(state, use)) return state;
  const p = state.players[use.playerId]!;
  const registered = {
    ...p,
    characterId: use.characterId ?? p.characterId,
    alignmentOverride: use.alignment ?? alignmentOf(p),
  };
  return { ...state, players: { ...state.players, [p.id]: registered } };
}

export interface RegistrationOffer {
  ids: string[];
  kind: 'alignment' | 'character' | 'both';
  characterIds?: string[];
}

/** Keep the shortcut on the actual check, restricted to subjects the ability reads. */
export function nightRegistration(
  ctx: NightContext,
  behaviour: NightBehaviour | undefined,
  choices: string[],
  selected: unknown,
): RegistrationOffer | null {
  const { state, actor } = ctx;
  const members = revolutionaryPair(state)?.filter((id) => mayRegister(state, id));
  if (!members?.length || !behaviour || !ctx.sober || ctx.trueInfo || ctx.fibbin) return null;
  const role = abilityOf(state, actor);
  let kind: RegistrationOffer['kind'] = 'character';
  let subjects: string[] | undefined;
  let characterIds: string[] | undefined;
  if (behaviour.kind === 'character') {
    const subject = behaviour.subject(ctx);
    subjects = subject ? [subject] : [];
  } else if (behaviour.kind === 'number') {
    if (role === 'empath') {
      subjects = behaviour.highlights?.(ctx).map((h) => h.playerId) ?? [];
      kind = 'alignment';
    } else if (role === 'oracle') {
      subjects = members.filter((id) => !state.players[id]?.alive);
      kind = 'alignment';
    } else if (role === 'chef') kind = 'alignment';
    else if (role !== 'clockmaker') return null;
  } else if (behaviour.kind === 'choose') {
    if (role === 'seamstress') kind = 'alignment';
    else if (!['dreamer', 'fortuneteller', 'ravenkeeper', 'harlot'].includes(role ?? ''))
      return null;
    subjects = choices;
  } else if (behaviour.kind === 'players' && behaviour.showCharacters) {
    subjects = Array.isArray(selected)
      ? selected.filter((id): id is string => typeof id === 'string')
      : [];
  } else if (behaviour.kind === 'oneOfTwo') {
    const info = state.startingInfo[infoKeyFor(actor, behaviour.rules.holderId)];
    const zero =
      behaviour.rules.allowsZero && info?.shownCharacterId === null && info.playerIds.length === 0;
    if (info?.playerIds.length === 2) subjects = info.playerIds;
    else if (zero)
      subjects = members.filter(
        (id) => findCharacter(state.players[id]!.characterId!)?.team === 'outsider',
      );
    characterIds = characterChoices(state).filter(
      (c) => (getCharacter(c).team === behaviour.rules.team) !== zero,
    );
  } else return null;
  const ids = members.filter((id) => !subjects || subjects.includes(id));
  return ids.length ? { ids, kind, ...(characterIds && { characterIds }) } : null;
}

export function registrationForAnswer(
  state: GameState,
  offer: RegistrationOffer | null,
  draft: RevolutionaryRegistration | null | undefined,
) {
  if (
    !draft ||
    draft.type !== 'RevolutionaryRegistered' ||
    !offer?.ids.includes(draft.playerId) ||
    (offer.characterIds &&
      (!draft.characterId || !offer.characterIds.includes(draft.characterId))) ||
    !validRegistration(state, draft)
  )
    return null;
  if (
    offer.kind === 'alignment'
      ? !draft.alignment || draft.characterId
      : !draft.characterId || draft.alignment
  )
    return null;
  return draft;
}

/** Keep the draft private to one check. Re-check on completion in case the Storyteller
 * edited a two-player clue, changed the subject, or skipped the step. */
export function revolutionaryForAnswer(
  ctx: NightContext | undefined,
  result: StepResult,
): RevolutionaryRegistration[] {
  const use = ctx?.revolutionary;
  if (!ctx || !use) return [];
  switch (result.kind) {
    case 'oneOfTwo':
      if (result.shownCharacterId === null) return [use];
      return result.playerIds.includes(use.playerId) && result.shownCharacterId === use.characterId
        ? [use]
        : [];
    case 'players':
    case 'character':
    case 'pair':
    case 'yesno':
      return result.playerIds.includes(use.playerId) ? [use] : [];
    case 'number':
      return [use];
    default:
      return [];
  }
}
export function oneOfTwoRegistrationProblem(ctx: NightContext, holderId: string) {
  const use = ctx.revolutionary;
  if (!use) return null;
  const info = ctx.state.startingInfo[infoKeyFor(ctx.actor, holderId)];
  if (!info || !info.shownCharacterId || info.shownCharacterId === use.characterId) return null;
  return 'Choose the registered token for this clue, or switch back to normal registration.';
}
