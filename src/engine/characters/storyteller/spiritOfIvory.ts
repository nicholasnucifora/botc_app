import type { GameState, PlayerState } from '../../model/state';
import { alignmentOf, nonTravellers } from '../../selectors/players';
import { hasStorytellerCharacter } from '../../selectors/storyteller';
import { baseTeamCounts, MAX_PLAYERS, MIN_PLAYERS } from '../../setup/counts';

/** Public setup numbers only. Never announce the current number of evil players. */
function allowance(count: number) {
  if (count < MIN_PLAYERS || count > MAX_PLAYERS) return null;
  const { minion, demon } = baseTeamCounts(count);
  const normal = minion + demon;
  return { normal, limit: normal + 1 };
}

export function ivoryBagNote(count: number) {
  const numbers = allowance(count);
  if (!numbers) return null;
  return `Start with the usual ${numbers.normal} evil players. If someone turns evil, the team can grow to ${numbers.limit}. Leave the bag unchanged.`;
}

export function ivoryAnnouncement(state: GameState) {
  const count = nonTravellers(state).length;
  const numbers = allowance(count);
  if (!numbers)
    return 'The evil team can grow by one above the number on the setup sheet. Dead players still count.';
  const group = count === state.seating.length ? 'players' : 'players excluding Travellers';
  return `With ${count} ${group}, the usual evil team has ${numbers.normal} players. Once ${numbers.limit} are evil, nobody else can turn evil. Dead players still count.`;
}

/** Private. Death and false registration never change a player's actual team. */
export function spiritOfIvory(state: GameState) {
  if (!hasStorytellerCharacter(state, 'spiritofivory')) return null;
  const players = nonTravellers(state);
  const numbers = allowance(players.length);
  if (!numbers) return null;
  const evil = players.filter((p) => alignmentOf(p) === 'evil').length;
  return {
    ...numbers,
    evil,
    full: evil >= numbers.limit,
    hasTravellers: players.length !== state.seating.length,
  };
}

/** For a single conversion. Swapping two players' teams doesn't add anyone. */
export function ivoryBlocks(state: GameState, target: PlayerState) {
  return alignmentOf(target) === 'good' && !!spiritOfIvory(state)?.full;
}
