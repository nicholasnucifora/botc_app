import { bluffAvailable, popeBluff } from './pope';
import { withSupplement } from './bootlegger';
import { findCharacter, getCharacter } from '../../data/characters';
import type { Script } from '../../data/scripts';
import type { GameEvent, OutsiderChoices } from '../model/events';
import type { Bag, GameState, PlayerState } from '../model/state';
import type { CharacterId, PlayerId } from '../model/types';
import { seatedPlayers } from '../selectors/players';
import {
  bagCounts,
  duplicateCharacter,
  legalTeamCounts,
  MAX_PLAYERS,
  MIN_PLAYERS,
  sameCounts,
  splitProblem,
  type TeamCounts,
} from './counts';
import type { SetupIssue } from './issues';
import { randomDealAround, shuffle } from './randomDeal';

/**
 * The characters in play. Games set up before bags existed get one derived from the
 * characters already assigned.
 */
export function effectiveBag(state: GameState): Bag {
  if (state.bag) return state.bag;
  const players = seatedPlayers(state);
  return {
    characterIds: players.flatMap((p) => (p.characterId ? [p.characterId] : [])),
    drunkBelieves: players.find((p) => p.characterId === 'drunk')?.believedCharacterId ?? null,
    pinned: [],
  };
}

/**
 * Changes the bag and keeps the grimoire matching it: players whose character is still in the
 * bag keep it, characters taken out are cleared, and characters put in go to players without
 * one, at random. So swapping one token for another gives the new one to the same player. A
 * Traveller that's for someone in particular goes to them, whatever they had before.
 * A Demon bluff that's now in the bag stops being one, and a red herring chosen as a character
 * that isn't goes too.
 */
export function bagEvents(
  state: GameState,
  next: Bag,
  random: () => number = Math.random,
): GameEvent[] {
  const events: GameEvent[] = [{ type: 'BagChosen', ...next }];
  const inBag = new Set(next.characterIds);
  const remaining = [...next.characterIds];
  const roleless: PlayerId[] = [];
  const drunks: PlayerState[] = [];
  /** Travellers that are for someone in particular, by whose they are. */
  const given = new Map<PlayerId, CharacterId>();
  for (const [characterId, { playerId }] of Object.entries(state.travellerPlans)) {
    if (playerId && inBag.has(characterId)) given.set(playerId, characterId);
  }
  const isGiven = (characterId: CharacterId) => [...given.values()].includes(characterId);
  const deal = (playerId: PlayerId, characterId: CharacterId) => {
    events.push({ type: 'CharacterAssigned', playerId, characterId });
    // A Traveller's side goes with it, if it's been decided.
    const alignment = state.travellerPlans[characterId]?.alignment;
    if (alignment) events.push({ type: 'TravellerAlignmentSet', playerId, alignment });
  };

  for (const p of seatedPlayers(state)) {
    const theirs = given.get(p.id);
    const keeps = theirs
      ? p.characterId === theirs
      : p.characterId !== null && remaining.includes(p.characterId) && !isGiven(p.characterId);
    if (keeps) {
      remaining.splice(remaining.indexOf(p.characterId!), 1);
      if (p.characterId === 'drunk') drunks.push(p);
    } else {
      if (p.characterId) events.push({ type: 'CharacterCleared', playerId: p.id });
      if (!theirs) roleless.push(p.id);
    }
  }
  for (const [playerId, characterId] of given) {
    if (remaining.includes(characterId)) deal(playerId, characterId);
  }

  const toDeal = shuffle(
    remaining.filter((id) => !isGiven(id)),
    random,
  );
  const takers = shuffle(roleless, random);
  toDeal.forEach((characterId, i) => {
    const playerId = takers[i];
    if (!playerId) return; // more characters than players: validation reports it
    deal(playerId, characterId);
    if (characterId === 'drunk') {
      drunks.push({ ...state.players[playerId]!, believedCharacterId: null });
    }
  });

  for (const drunkPlayer of drunks) {
    if (drunkPlayer.believedCharacterId === next.drunkBelieves) continue;
    if (!next.drunkBelieves) {
      // Reassigning a Drunk clears their old cover when the last legal copy is removed.
      deal(drunkPlayer.id, 'drunk');
    } else {
      events.push({
        type: 'DrunkCharacterChosen',
        playerId: drunkPlayer.id,
        believedCharacterId: next.drunkBelieves,
      });
    }
  }
  // A red herring chosen as a character goes when it leaves the bag, or the Fortune Teller does.
  const fortuneTeller = inBag.has('fortuneteller') || next.drunkBelieves === 'fortuneteller';
  if (state.redHerringRole && (!inBag.has(state.redHerringRole) || !fortuneTeller)) {
    events.push({ type: 'RedHerringRoleSet', characterId: null });
  }
  const bluffs = state.bluffs.filter((id) =>
    bluffAvailable(next.characterIds, id, state.storytellerCharacters),
  );
  if (bluffs.length !== state.bluffs.length) {
    events.push({ type: 'BluffsSet', characterIds: bluffs });
  }
  return events;
}

export interface RandomBagOptions {
  outsiderChoices?: OutsiderChoices;
  /** Characters to build around (the ones the Storyteller picked). */
  keep?: readonly CharacterId[];
  /** Keep this as the Drunk's token if the Drunk ends up in and it's still legal. */
  drunkBelieves?: CharacterId | null;
  /** Fabled and Loric in play (the Sentinel allows other Outsider counts). */
  storytellerCharacters?: readonly CharacterId[];
  /** Characters to leave out unless there's nothing else (bluffs already chosen). */
  avoid?: readonly CharacterId[];
  random?: () => number;
}

/**
 * A random legal bag for the number of players (not counting Travellers), built around any
 * characters the Storyteller picked. Says why if that's impossible (e.g. 2 Minions picked for
 * 7 players).
 */
export function randomBag(
  script: Script,
  playerCount: number,
  {
    keep = [],
    drunkBelieves = null,
    storytellerCharacters = [],
    outsiderChoices,
    avoid = [],
    random = Math.random,
  }: RandomBagOptions = {},
): { bag: Bag } | { problem: string } {
  const result = randomDealAround(
    script,
    playerCount,
    keep,
    storytellerCharacters,
    random,
    avoid,
    outsiderChoices,
  );
  if ('problem' in result) return result;
  const ids = result.deal.map((d) => d.characterId);
  // The Drunk's token is kept only if the Drunk was one of the picks.
  const keptBelief =
    drunkBelieves &&
    keep.includes('drunk') &&
    bluffAvailable(ids, drunkBelieves, storytellerCharacters)
      ? drunkBelieves
      : null;
  return {
    bag: {
      characterIds: ids,
      ...(outsiderChoices && { outsiderChoices }),
      drunkBelieves:
        keptBelief ?? result.deal.find((d) => d.believedCharacterId)?.believedCharacterId ?? null,
      pinned: [...keep],
    },
  };
}

const TEAM_NAMES: Record<keyof TeamCounts, [one: string, many: string]> = {
  townsfolk: ['Townsfolk', 'Townsfolk'],
  outsider: ['Outsider', 'Outsiders'],
  minion: ['Minion', 'Minions'],
  demon: ['Demon', 'Demons'],
};
const teamName = (team: keyof TeamCounts, n: number) => TEAM_NAMES[team][n === 1 ? 0 : 1];

/** Checks the bag against the number of players (docs/RULES_TROUBLE_BREWING.md §1). */
export function validateBag(state: GameState, script: Script): SetupIssue[] {
  if (!state.bag) return [];
  script = withSupplement(script, state.bootlegger);
  const bag = state.bag;
  const issues: SetupIssue[] = [];
  const error = (message: string) => issues.push({ severity: 'error', section: 'bag', message });
  const defs = bag.characterIds.map(getCharacter);
  const people = state.seats.length;
  const duplicate = duplicateCharacter(bag.characterIds, state.storytellerCharacters);
  if (duplicate) error(duplicate);

  if (bag.characterIds.length !== people) {
    const diff = people - bag.characterIds.length;
    error(
      diff > 0
        ? `Choose ${diff} more character${diff === 1 ? '' : 's'}: ${people} people are playing.`
        : `Remove ${-diff} character${diff === -1 ? '' : 's'}: only ${people} people are playing.`,
    );
  }

  for (const def of defs) {
    if (def.team !== 'traveller' && !script.characterIds.includes(def.id)) {
      error(`${def.name} isn't on ${script.name}.`);
    }
  }

  const travellers = defs.filter((d) => d.team === 'traveller');
  // Asked as each one's added. Games from before that have whoever they were handed to.
  for (const def of state.handedOut ? [] : travellers) {
    if (state.travellerPlans[def.id]) continue;
    issues.push({
      severity: 'error',
      section: 'bag',
      topic: 'travellers',
      message: `Who's the ${def.name}? Choose someone, or someone at random.`,
    });
  }

  const counted = people - travellers.length;
  if (counted < MIN_PLAYERS || counted > MAX_PLAYERS) {
    error(
      `${script.name} needs ${MIN_PLAYERS}–${MAX_PLAYERS} players, not counting Travellers. There are ${counted}.`,
    );
  } else if (bag.characterIds.length === people) {
    // Only once the number is right; while picking, the counts bar shows progress.
    const legal = legalTeamCounts(
      counted,
      bag.characterIds,
      state.storytellerCharacters,
      script,
      bag.outsiderChoices,
    );
    const expected = legal[0];
    if (!expected) {
      error(splitProblem(bag.characterIds, state.storytellerCharacters));
      return issues;
    }
    const actual = bagCounts(bag.characterIds);
    const off = (Object.keys(expected) as Array<keyof TeamCounts>).filter(
      (t) => expected[t] !== actual[t],
    );
    if (!legal.some((c) => sameCounts(c, actual))) {
      const baron = bag.characterIds.includes('baron') ? ' with the Baron' : '';
      const sentinel =
        legal.length > 1
          ? ` (possible Outsider counts: ${[...new Set(legal.map((c) => c.outsider))].sort((a, b) => a - b).join(', ')})`
          : '';
      error(
        `For ${counted} players${baron} you need ${off.map((t) => `${expected[t]} ${teamName(t, expected[t])}`).join(', ')} (you have ${off.map((t) => actual[t]).join(', ')})${sentinel}.`,
      );
    }
  }

  if (bag.characterIds.includes('drunk')) {
    const believed = bag.drunkBelieves ? findCharacter(bag.drunkBelieves) : undefined;
    if (!believed) {
      error('Choose the Townsfolk token you put in the bag instead of the Drunk.');
    } else if (
      believed.team !== 'townsfolk' ||
      !script.characterIds.includes(believed.id) ||
      (bag.characterIds.includes(believed.id) &&
        !popeBluff(bag.characterIds, believed.id, state.storytellerCharacters))
    ) {
      error(
        state.storytellerCharacters.includes('pope')
          ? 'Choose an absent or duplicated Townsfolk on the script for the Drunk.'
          : `The Drunk's token must be a Townsfolk that isn't in play, not the ${believed.name}.`,
      );
    }
  }
  return issues;
}
