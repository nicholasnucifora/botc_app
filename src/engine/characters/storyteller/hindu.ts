import { TRAVELLERS } from '../../../data/characters';
import type { Death, GameState } from '../../model/state';
import { samePhase } from '../../selectors/life';
import { alignmentOf, characterOf, seatedPlayers } from '../../selectors/players';

const editions: Record<string, string> = {
  'trouble-brewing': 'tb',
  'sects-and-violets': 'snv',
  'bad-moon-rising': 'bmr',
};

export function hinduNumber(state: GameState) {
  if (!state.storytellerCharacters.includes('hindu') || state.phase.kind === 'setup') return null;
  const n = state.deaths.filter((d) => !d.seeming && d.cause !== 'left').length + 1;
  return n <= 4 ? n : null;
}

export type HinduDeath = Death & { hindu: NonNullable<Death['hindu']> };

/** One pick at a time even when a single action caused multiple deaths. Older games
 * may already have passed dawn or dusk without recording a choice. */
export function pendingHindu(state: GameState) {
  if (state.result || !state.storytellerCharacters.includes('hindu')) return;
  return state.deaths.find(
    (d): d is HinduDeath =>
      !!d.hindu &&
      !d.hindu.introduced &&
      samePhase(state.phase, d.phase) &&
      state.seating.includes(d.playerId) &&
      (!!d.hindu.travellerId || !state.players[d.playerId]?.alive),
  );
}

/** Use the edition's five. If all five are taken, keep the turn playable without duplicating tokens. */
export function hinduChoices(state: GameState) {
  const edition = editions[state.scriptId];
  const taken = new Set(seatedPlayers(state).map((p) => p.characterId));
  const available = TRAVELLERS.filter((c) => !taken.has(c.id));
  const recommended = available.filter((c) => c.edition === edition);
  return {
    choices: recommended.length ? recommended : available,
    fallback: !!edition && !recommended.length,
  };
}

export function hinduHeirs(state: GameState) {
  if (!state.hinduSuccession) return [];
  return seatedPlayers(state).filter((p) => p.alive && characterOf(p)?.team === 'minion');
}

export function hinduDemonDeath(state: GameState) {
  return state.deaths.find(
    (d) =>
      d.hindu &&
      !d.hindu.travellerId &&
      samePhase(d.phase, state.phase) &&
      characterOf(d.hindu.before)?.team === 'demon',
  );
}

export function needsHinduHeir(death: HinduDeath) {
  return characterOf(death.hindu.before)?.team === 'demon';
}

export function hinduIntroduction(state: GameState, death: HinduDeath) {
  const side = alignmentOf(death.hindu.before);
  const demon =
    side === 'evil'
      ? seatedPlayers(state).find((p) => p.alive && characterOf(p)?.team === 'demon')
      : undefined;
  return { side, demon };
}

export function validHinduPick(
  state: GameState,
  death: HinduDeath,
  characterId: string,
  heirId?: string,
) {
  if (death.hindu.travellerId || !hinduChoices(state).choices.some((c) => c.id === characterId))
    return false;
  if (needsHinduHeir(death)) return hinduHeirs(state).some((p) => p.id === heirId);
  return !heirId;
}

/** If a reincarnation happened, later information still asks about the role that died. */
export function atDeath(state: GameState, death: Death) {
  return death.hindu?.before ?? state.players[death.playerId];
}
