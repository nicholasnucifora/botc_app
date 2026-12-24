import { ordinarySetup } from './sheets';
import { evilInfoWith } from '../selectors/storyteller';
import { canCopy, copyIssue, bluffAvailable } from './pope';
import { getCharacter } from '../../data/characters';
import type { Script } from '../../data/scripts';
import { characterModule } from '../characters/registry';
import type { GameEvent, OutsiderChoices } from '../model/events';
import type { CharacterId, PlayerId } from '../model/types';
import type { Team } from '../../data/schema';
import { baseTeamCounts, legalTeamCounts, splitProblem, MAX_PLAYERS, MIN_PLAYERS } from './counts';

export interface DealtCharacter {
  characterId: CharacterId;
  /** For the Drunk: the Townsfolk they believe they are (not otherwise in play). */
  believedCharacterId?: CharacterId;
}

/**
 * A random, legal set of characters for the player count, in random order: one Demon, the
 * right number of Minions, then Outsiders and Townsfolk with setup abilities applied (e.g. the
 * Baron's +2 Outsiders), and a believed Townsfolk for the Drunk.
 *
 * It's a starting point the Storyteller rearranges to match the tokens actually drawn, so it
 * only has to be legal, not match anything. Returns null outside 5–15 players.
 */
export function randomDeal(
  script: Script,
  playerCount: number,
  random: () => number = Math.random,
): DealtCharacter[] | null {
  const result = randomDealAround(script, playerCount, [], [], random);
  return 'deal' in result ? result.deal : null;
}

/**
 * Like randomDeal, but always including the characters in `keep` (the ones the Storyteller
 * picked) and filling the rest at random, with the ones in `avoid` only if there's nothing else.
 * With the Sentinel, any of its Outsider counts can come up. Says why when it can't be done, e.g.
 * too many Minions picked.
 */
export function randomDealAround(
  script: Script,
  playerCount: number,
  keep: readonly CharacterId[],
  storytellerCharacters: readonly CharacterId[] = [],
  random: () => number = Math.random,
  avoid: readonly CharacterId[] = [],
  outsiderChoices?: OutsiderChoices,
): { deal: DealtCharacter[] } | { problem: string } {
  // Some picks only fit with the right random Minion (e.g. 2 Outsiders need the Baron at 7
  // players), so try a few times before saying it can't be done.
  let first: { problem: string } | undefined;
  for (let attempt = 0; attempt < 50; attempt++) {
    const result = dealAround(
      script,
      playerCount,
      keep,
      storytellerCharacters,
      random,
      avoid,
      outsiderChoices,
    );
    if ('deal' in result) return result;
    first ??= result;
  }
  // A small custom pool may only work with one exact mix of setup modifiers.
  // Try every relevant split before turning down a legal request.
  if (script.id.startsWith('custom-')) {
    const ids = shuffle(script.characterIds, random).sort(
      (a, b) => Number(avoid.includes(a)) - Number(avoid.includes(b)),
    );
    const solution = ordinarySetup(
      { ...script, characterIds: ids },
      playerCount,
      keep,
      storytellerCharacters,
      outsiderChoices,
    );
    if (solution)
      return dealAround(
        script,
        playerCount,
        solution,
        storytellerCharacters,
        random,
        avoid,
        outsiderChoices,
      );
  }
  return first!;
}

function dealAround(
  script: Script,
  playerCount: number,
  keep: readonly CharacterId[],
  storytellerCharacters: readonly CharacterId[],
  random: () => number,
  avoid: readonly CharacterId[],
  outsiderChoices?: OutsiderChoices,
): { deal: DealtCharacter[] } | { problem: string } {
  if (playerCount < MIN_PLAYERS || playerCount > MAX_PLAYERS) {
    return { problem: `${script.name} needs ${MIN_PLAYERS}–${MAX_PLAYERS} players.` };
  }
  // Choosing the Godfather's effect by hand keeps that Minion on a re-roll too.
  const modifiers = script.characterIds.filter(
    (id) =>
      outsiderChoices?.[id] !== undefined &&
      (characterModule(id).setupChoices || id === 'vigormortis'),
  );
  const kept = [...keep, ...modifiers].filter(
    (id, i, all) =>
      script.characterIds.includes(id) &&
      (all.indexOf(id) === i || canCopy(id, storytellerCharacters)),
  );
  const keptOf = (team: Team) => kept.filter((id) => getCharacter(id).team === team);
  /** In random order, but the ones to avoid last. */
  const shuffled = (ids: readonly CharacterId[]) => {
    const order = shuffle(ids, random);
    return [
      ...order.filter((id) => !avoid.includes(id)),
      ...order.filter((id) => avoid.includes(id)),
    ];
  };
  const pool = (team: Team) =>
    shuffled(
      script.characterIds.filter((id) => getCharacter(id).team === team && !kept.includes(id)),
    );
  // The picked ones of that type, topped up at random. Null if more were picked than allowed.
  const fill = (team: Team, n: number) => {
    const mine = keptOf(team);
    return mine.length > n ? null : [...mine, ...pool(team).slice(0, n - mine.length)];
  };
  const tooMany = (team: Team, n: number, extra = '') =>
    ({
      problem: `You picked ${keptOf(team).length} ${TEAM_WORDS[team][keptOf(team).length === 1 ? 0 : 1]}, but ${playerCount} players have ${n}${extra}. Untap some, or pick fewer.`,
    }) as const;

  const base = baseTeamCounts(playerCount);
  const demons = fill('demon', base.demon);
  if (!demons) return tooMany('demon', base.demon);
  const minions = fill('minion', base.minion);
  if (!minions) return tooMany('minion', base.minion);

  const options = legalTeamCounts(
    playerCount,
    [...demons, ...minions, ...keptOf('outsider')],
    storytellerCharacters,
    script,
    outsiderChoices,
  );
  if (!options.length) return { problem: splitProblem(kept, storytellerCharacters) };
  const fitting = options.filter(
    (c) => keptOf('outsider').length <= c.outsider && keptOf('townsfolk').length <= c.townsfolk,
  );
  if (fitting.length === 0) {
    const standard = options[0]!;
    const baron = minions.includes('baron') ? ' with the Baron' : '';
    return keptOf('outsider').length > standard.outsider
      ? tooMany('outsider', standard.outsider, baron)
      : tooMany('townsfolk', standard.townsfolk, baron);
  }
  const counts = fitting[Math.floor(random() * fitting.length)]!;
  const outsiders = fill('outsider', counts.outsider)!;
  const townsfolk = fill('townsfolk', counts.townsfolk)!;

  if (copyIssue([...townsfolk, ...outsiders], storytellerCharacters)) {
    if (townsfolk.length <= keptOf('townsfolk').length)
      return {
        problem: 'Pope needs room for a duplicate. Free a Townsfolk slot or add a copy by hand.',
      };
    townsfolk.pop();
    const candidates = shuffled([...townsfolk, ...outsiders]);
    const copy = candidates[0];
    if (!copy) return { problem: 'Pope needs a good character to copy.' };
    if (getCharacter(copy).team === 'outsider') outsiders.push(copy);
    else townsfolk.push(copy);
  }
  const chosen = [...demons, ...minions, ...outsiders, ...townsfolk];
  if (chosen.length !== playerCount) {
    return { problem: `${script.name} doesn't have enough characters for that.` };
  }
  const unused = shuffled(
    script.characterIds.filter(
      (id) => getCharacter(id).team === 'townsfolk' && !chosen.includes(id),
    ),
  );
  if (script.id.startsWith('custom-')) {
    const spare = script.characterIds.filter((id) =>
      bluffAvailable(chosen, id, storytellerCharacters),
    );
    if (chosen.includes('drunk') && !unused.length) {
      const duplicate = spare.find((id) => getCharacter(id).team === 'townsfolk');
      if (!duplicate)
        return {
          problem:
            'The Drunk needs a spare Townsfolk token. Try a different Outsider or add another Townsfolk to the sheet.',
        };
      unused.push(duplicate);
    }
    if (
      evilInfoWith(playerCount, storytellerCharacters) &&
      spare.filter(
        (id) =>
          (!chosen.includes('drunk') || id !== unused[0]) &&
          ['townsfolk', 'outsider'].includes(getCharacter(id).team),
      ).length < 3
    )
      return {
        problem:
          'Leave three good characters for Demon bluffs as well as any token for the Drunk. Try another bag or a larger sheet.',
      };
  }
  return {
    deal: shuffle(chosen, random).map((characterId) =>
      characterId === 'drunk' && unused[0]
        ? { characterId, believedCharacterId: unused[0] }
        : { characterId },
    ),
  };
}

const TEAM_WORDS: Record<Team, [one: string, many: string]> = {
  townsfolk: ['Townsfolk', 'Townsfolk'],
  outsider: ['Outsider', 'Outsiders'],
  minion: ['Minion', 'Minions'],
  demon: ['Demon', 'Demons'],
  traveller: ['Traveller', 'Travellers'],
  fabled: ['Fabled', 'Fabled'],
  loric: ['Loric', 'Loric'],
};

export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

export interface Person {
  name: string;
  rosterId: string | null;
}

/** How people sat last time: friends-list ids clockwise from seat 1, and the Storyteller. */
export interface RememberedSeating {
  rosterIds: Array<string | null>;
  storytellerSlot: number | null;
}

/**
 * The events that seat everyone playing tonight. If they played together just before
 * (`remembered`), they sit as they did then, with anyone new at the end; otherwise in a random
 * order. Their roles come from the bag the Storyteller chooses next; then people and tokens are
 * dragged into place.
 */
export function seatEventsFor(
  people: readonly Person[],
  newId: () => PlayerId,
  random: () => number = Math.random,
  remembered: RememberedSeating | null = null,
): GameEvent[] {
  const known = (remembered?.rosterIds ?? []).flatMap((id) => {
    const person = id ? people.find((p) => p.rosterId === id) : undefined;
    return person ? [person] : [];
  });
  const follow = known.length >= 2;
  const seated = follow
    ? [
        ...known,
        ...shuffle(
          people.filter((p) => !known.includes(p)),
          random,
        ),
      ]
    : shuffle(people, random);
  // The same table: the Storyteller sits where they did too.
  const sameTable =
    follow && remembered?.storytellerSlot != null && seated.length === remembered.rosterIds.length;
  return [
    { type: 'SeatsArranged', seats: seated.map(() => null) },
    ...seated.map((person, seatIndex): GameEvent => ({
      type: 'PlayerSat',
      playerId: newId(),
      name: person.name,
      rosterId: person.rosterId,
      seatIndex,
    })),
    ...(sameTable
      ? [{ type: 'StorytellerPositioned' as const, slot: remembered!.storytellerSlot! }]
      : []),
  ];
}
