import { getCharacter } from '../../data/characters';
import { getScript } from '../../data/scripts';
import type { GameState, PlayerState } from '../model/state';
import type { PlayerId } from '../model/types';
import { isDemon } from '../resolution/death';
import { alignmentOf, characterOf, isTraveller, seatedPlayers } from '../selectors/players';

/** Something to tell the Savant, and whether it's true. */
export interface SavantStatement {
  text: string;
  true: boolean;
}

/**
 * Ideas for the Savant's 2 statements (1 true, 1 false), worked out from the grimoire. Like
 * Townsfolk info: counts, groups of players, characters in play. Never "X is the Demon"
 * outright. `random` picks which players and numbers to use, so "More ideas" gives new ones.
 */
export function savantStatements(
  state: GameState,
  savantId: PlayerId,
  random: () => number = Math.random,
): { true: string[]; false: string[] } {
  const players = seatedPlayers(state).filter((p) => !isTraveller(p) && p.characterId);
  const others = players.filter((p) => p.id !== savantId);
  const pick = <T>(list: readonly T[]): T | undefined => list[Math.floor(random() * list.length)];
  const shuffle = <T>(list: readonly T[]): T[] =>
    [...list]
      .map((v) => ({ v, k: random() }))
      .sort((a, b) => a.k - b.k)
      .map((x) => x.v);
  const evil = (p: PlayerState) => alignmentOf(p) === 'evil';
  const statements: SavantStatement[] = [];
  const add = (text: string, isTrue: boolean) => statements.push({ text, true: isTrue });
  const offBy = (n: number) => (n === 0 || random() < 0.5 ? n + 1 : n - 1);

  // How many evil players are alive.
  const evilAlive = players.filter((p) => p.alive && evil(p)).length;
  add(
    `There ${evilAlive === 1 ? 'is' : 'are'} ${evilAlive} evil ${evilAlive === 1 ? 'player' : 'players'} alive.`,
    true,
  );
  const wrongEvil = offBy(evilAlive);
  add(
    `There ${wrongEvil === 1 ? 'is' : 'are'} ${wrongEvil} evil ${wrongEvil === 1 ? 'player' : 'players'} alive.`,
    false,
  );

  // How many Outsiders are in play.
  const outsiders = players.filter((p) => characterOf(p)?.team === 'outsider').length;
  add(
    `There ${outsiders === 1 ? 'is' : 'are'} ${outsiders} ${outsiders === 1 ? 'Outsider' : 'Outsiders'} in play.`,
    true,
  );
  const wrongOutsiders = offBy(outsiders);
  add(
    `There ${wrongOutsiders === 1 ? 'is' : 'are'} ${wrongOutsiders} ${wrongOutsiders === 1 ? 'Outsider' : 'Outsiders'} in play.`,
    false,
  );

  // The Demon is one of 3 players.
  const demon = pick(others.filter(isDemon));
  const notDemons = others.filter((p) => !isDemon(p));
  if (demon && notDemons.length >= 3) {
    const withDemon = shuffle([demon, ...shuffle(notDemons).slice(0, 2)]);
    add(
      `The Demon is ${list(
        withDemon.map((p) => p.name),
        'or',
      )}.`,
      true,
    );
    const without = shuffle(notDemons).slice(0, 3);
    add(
      `The Demon is ${list(
        without.map((p) => p.name),
        'or',
      )}.`,
      false,
    );
  }

  // A player is (or isn't) a Minion.
  const minion = pick(others.filter((p) => characterOf(p)?.team === 'minion'));
  const goodOne = pick(others.filter((p) => !evil(p)));
  if (minion) add(`${minion.name} is a Minion.`, true);
  if (goodOne) add(`${goodOne.name} is a Minion.`, false);

  // Two players are the same alignment.
  const [a, b] = shuffle(others);
  if (a && b) {
    const same = alignmentOf(a) === alignmentOf(b);
    add(`${a.name} and ${b.name} are the same alignment.`, same);
    add(`${a.name} and ${b.name} are different alignments.`, !same);
  }

  // A character is (or isn't) in play.
  const inPlay = new Set(players.map((p) => p.characterId));
  const scriptGood = getScript(state.scriptId).characterIds.filter((id) => {
    const team = getCharacter(id).team;
    return team === 'townsfolk' || team === 'outsider';
  });
  const present = pick(scriptGood.filter((id) => inPlay.has(id)));
  const absent = pick(scriptGood.filter((id) => !inPlay.has(id)));
  if (present) add(`The ${getCharacter(present).name} is in play.`, true);
  if (absent) add(`The ${getCharacter(absent).name} is in play.`, false);

  // Evil players sitting together.
  const seating = state.seating.filter((id) => players.some((p) => p.id === id));
  const together = seating.some((id, i) => {
    const next = seating[(i + 1) % seating.length]!;
    return next !== id && evil(state.players[id]!) && evil(state.players[next]!);
  });
  add('Two evil players are sitting next to each other.', together);
  add('No two evil players are sitting next to each other.', !together);

  // A neighbour of someone is evil.
  const someone = pick(others);
  if (someone) {
    const i = seating.indexOf(someone.id);
    const neighbours = [
      seating[(i + 1) % seating.length],
      seating[(i - 1 + seating.length) % seating.length],
    ]
      .filter((id): id is string => !!id && id !== someone.id)
      .map((id) => state.players[id]!);
    const anyEvil = neighbours.some(evil);
    add(`At least one of ${someone.name}'s neighbours is evil.`, anyEvil);
    add(`Both of ${someone.name}'s neighbours are good.`, !anyEvil);
  }

  return {
    true: shuffle(statements.filter((s) => s.true).map((s) => s.text)),
    false: shuffle(statements.filter((s) => !s.true).map((s) => s.text)),
  };
}

function list(names: string[], word: string): string {
  return names.length <= 1
    ? (names[0] ?? '')
    : `${names.slice(0, -1).join(', ')} ${word} ${names[names.length - 1]}`;
}

/** A repeatable sequence of random numbers from a seed (for "More ideas"). */
export function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 9301 + 49297) % 233280;
    return state / 233280;
  };
}
