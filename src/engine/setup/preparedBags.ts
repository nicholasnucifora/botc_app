import { stormIssue } from '../characters/storyteller/stormCatcher';
import { bluffAvailable } from './pope';
import { findCharacter } from '../../data/characters';
import { EMPTY_BOOTLEGGER, validSupplement, withSupplement } from './bootlegger';
import { manualExtras } from './jinxes';
import type { Script } from '../../data/scripts';
import type { Bootlegger, GameEvent, OutsiderChoices } from '../model/events';
import type { Bag, GameState } from '../model/state';
import type { CharacterId } from '../model/types';
import { evilInfoWith } from '../selectors/storyteller';
import { alignmentOf, seatedPlayers } from '../selectors/players';
import { bagEvents, effectiveBag, randomBag, type RandomBagOptions } from './bag';
import {
  EVIL_INFO_MIN_PLAYERS,
  bagCounts,
  duplicateCharacter,
  legalTeamCounts,
  MAX_PLAYERS,
  MIN_PLAYERS,
  sameCounts,
  splitProblem,
} from './counts';
import { shuffle } from './randomDeal';

/**
 * A bag prepared ahead of time (in the Storyteller's free time) for a script and a number of
 * players: the characters, the Drunk's Townsfolk token if the Drunk is in, any Fabled and Loric,
 * and the Demon's bluffs if they were chosen too. Used when a game starts with that many
 * players, and gone once that game is over.
 */
export interface PreparedBagContents {
  bootlegger?: Bootlegger;
  stormCatcher?: string;
  outsiderChoices?: OutsiderChoices;
  playerCount: number;
  characterIds: CharacterId[];
  drunkBelieves: CharacterId | null;
  /** Fabled and Loric for the game (the Toymaker, the Sentinel…). */
  storytellerCharacters: CharacterId[];
  /** 3 whenever the Demon will learn them, otherwise none. (Bags from before had none.) */
  bluffs: CharacterId[];
  /**
   * The Fortune Teller's red herring, as a good character in the bag: whoever gets it. Needed with
   * a Fortune Teller; optional with only a Drunk who thinks they're one.
   */
  redHerring: CharacterId | null;
}

/**
 * Whether a game with this bag has Demon bluffs: the same rule as in a game (7 or more players,
 * or the Toymaker; never with Tor).
 */
export function bagHasBluffs(
  playerCount: number,
  storytellerCharacters: readonly CharacterId[],
): boolean {
  return evilInfoWith(playerCount, storytellerCharacters);
}

/** Why a bag has no bluffs, for saying so where they'd be chosen. */
export function noBluffsReason(storytellerCharacters: readonly CharacterId[]): string {
  return storytellerCharacters.includes('tor')
    ? "No Demon bluffs: with Tor there's no Minion or Demon info."
    : `No Demon bluffs with fewer than ${EVIL_INFO_MIN_PLAYERS} players, unless the Toymaker is in (add it under Fabled & Loric).`;
}

/** What the Demon could bluff with this bag: absent good characters or good Pope duplicates. */
export function bluffChoices(
  script: Script,
  characterIds: readonly CharacterId[],
  extras: readonly string[] = [],
): CharacterId[] {
  return script.characterIds.filter((id) => {
    const team = findCharacter(id)?.team;
    return (
      (team === 'townsfolk' || team === 'outsider') && bluffAvailable(characterIds, id, extras)
    );
  });
}

/** Whether there's a Fortune Teller to have a red herring (a Drunk who thinks so counts). */
export function fortuneTellerIn(
  characterIds: readonly CharacterId[],
  drunkBelieves: CharacterId | null,
): boolean {
  return characterIds.includes('fortuneteller') || drunkBelieves === 'fortuneteller';
}

/** What can be the red herring: the good characters in the bag, the Fortune Teller too. */
export function redHerringChoices(characterIds: readonly CharacterId[]): CharacterId[] {
  return [...new Set(characterIds)].filter((id) => {
    const team = findCharacter(id)?.team;
    return team === 'townsfolk' || team === 'outsider';
  });
}

/** Once seated, actual alignment matters, including a good Traveller. */
export function redHerringPlayers(state: GameState) {
  return seatedPlayers(state)
    .filter((p) => alignmentOf(p) === 'good')
    .map((p) => p.id);
}

/** Draw from the same options as a manual pick, only on the Storyteller's request. */
export function pickRedHerring(choices: readonly string[], random = Math.random) {
  return choices.length ? choices[Math.floor(random() * choices.length)]! : null;
}

/** What goes with a bag's characters for night 1. */
export type NightOneExtras = Pick<PreparedBagContents, 'bluffs' | 'redHerring'>;

export const NO_EXTRAS: NightOneExtras = { bluffs: [], redHerring: null };

/**
 * What goes with a random bag, picked at random too, so it's ready to use: the Demon's 3 bluffs
 * (if there'll be any), and the red herring if there's a real Fortune Teller. Like the characters,
 * anything chosen by hand stays if it still fits, and what this picked last time is picked again.
 * Everything can be changed after.
 */
export function randomExtras(
  script: Script,
  bag: Omit<PreparedBagContents, keyof NightOneExtras>,
  {
    now = NO_EXTRAS,
    picked = NO_EXTRAS,
    random = Math.random,
  }: {
    /** What's chosen so far. */
    now?: NightOneExtras;
    /** Which of those were picked here last time, not by hand (the last `picked`). */
    picked?: NightOneExtras;
    random?: () => number;
  } = {},
): { extras: NightOneExtras; picked: NightOneExtras } {
  const { playerCount, characterIds, drunkBelieves, storytellerCharacters } = bag;

  const canBluff = bagHasBluffs(playerCount, storytellerCharacters)
    ? bluffChoices(script, characterIds, storytellerCharacters)
    : [];
  const byHand = now.bluffs.filter((id) => canBluff.includes(id) && !picked.bluffs.includes(id));
  // Never the Townsfolk the Drunk thinks they are: two players could end up claiming it.
  const rest = canBluff.filter((id) => !byHand.includes(id) && id !== drunkBelieves);
  const bluffs = shuffle(rest, random).slice(0, Math.max(0, 3 - byHand.length));

  const canBeHerring = fortuneTellerIn(characterIds, drunkBelieves)
    ? redHerringChoices(characterIds)
    : [];
  const herringByHand =
    now.redHerring !== null &&
    now.redHerring !== picked.redHerring &&
    canBeHerring.includes(now.redHerring);
  // With only a Drunk who thinks they're the Fortune Teller it's optional: left to be chosen.
  const redHerring =
    !herringByHand && characterIds.includes('fortuneteller')
      ? pickRedHerring(canBeHerring, random)
      : null;

  return {
    extras: {
      bluffs: [...byHand, ...bluffs],
      redHerring: herringByHand ? now.redHerring : redHerring,
    },
    picked: { bluffs, redHerring },
  };
}

/**
 * "Random legal bag": the characters, around the ones chosen by hand (`keep`), and what goes with
 * them, so it's ready to use (see `randomExtras`). A bluff chosen by hand stays a bluff: it's kept
 * out of the bag, unless there's no other character to use. Says why if it can't be done.
 */
export function randomReadyBag(
  script: Script,
  playerCount: number,
  {
    now = NO_EXTRAS,
    picked = NO_EXTRAS,
    storytellerCharacters = [],
    random = Math.random,
    ...options
  }: Omit<RandomBagOptions, 'avoid'> & { now?: NightOneExtras; picked?: NightOneExtras },
): { bag: Bag; extras: NightOneExtras; picked: NightOneExtras } | { problem: string } {
  const result = randomBag(script, playerCount, {
    ...options,
    storytellerCharacters,
    random,
    avoid: now.bluffs.filter((id) => !picked.bluffs.includes(id)),
  });
  if ('problem' in result) return result;
  const { characterIds, drunkBelieves } = result.bag;
  const bag = {
    playerCount,
    characterIds,
    drunkBelieves,
    storytellerCharacters: [...storytellerCharacters],
  };
  return { bag: result.bag, ...randomExtras(script, bag, { now, picked, random }) };
}

/** The Fabled and Loric to add for a bag, and to take out again if the last bag brought them. */
function fabledEvents(
  state: GameState,
  bag: readonly CharacterId[],
  lastBag: readonly CharacterId[] = [],
): GameEvent[] {
  const inPlay = state.storytellerCharacters;
  return [
    ...manualExtras(lastBag)
      .filter((id) => inPlay.includes(id) && !bag.includes(id))
      .map((id): GameEvent => ({ type: 'StorytellerCharacterRemoved', characterId: id })),
    ...manualExtras(bag)
      .filter((id) => !inPlay.includes(id))
      .map((id): GameEvent => ({ type: 'StorytellerCharacterAdded', characterId: id })),
  ];
}

const travellersIn = (state: GameState) =>
  effectiveBag(state).characterIds.filter((id) => findCharacter(id)?.team === 'traveller');

/**
 * Putting a prepared bag in a game: its characters (with any Travellers already chosen), and
 * whatever else it holds, so it's ready for night 1. What the bag it's `replacing` brought goes
 * out with it. Who made it is noted for the review.
 */
export function preparedBagEvents(
  state: GameState,
  bag: PreparedBagContents & { id: string; preparedBy: string | null },
  { preparedByName, replacing }: { preparedByName: string; replacing?: PreparedBagContents },
): GameEvent[] {
  const characterIds = [...bag.characterIds, ...travellersIn(state)];
  const events = bagEvents(state, {
    characterIds,
    ...(bag.outsiderChoices && { outsiderChoices: bag.outsiderChoices }),
    drunkBelieves: bag.drunkBelieves,
    pinned: [...bag.characterIds],
  });
  events.push(...fabledEvents(state, bag.storytellerCharacters, replacing?.storytellerCharacters));
  if (bag.storytellerCharacters.includes('bootlegger')) {
    events.push({ type: 'BootleggerSet', choices: bag.bootlegger ?? EMPTY_BOOTLEGGER });
  }
  // An older bag with no choice must never inherit the last bag's announcement.
  if (
    bag.storytellerCharacters.includes('stormcatcher') &&
    (bag.stormCatcher || state.stormCatcher)
  ) {
    events.push({ type: 'StormCatcherNamed', characterId: bag.stormCatcher ?? null });
  }
  const bluffs = bluffsFromBag(
    bag.bluffs,
    replacing ? [] : state.bluffs,
    characterIds,
    bag.storytellerCharacters,
  );
  if (bluffs.join() !== state.bluffs.join() || events.some((e) => e.type === 'BluffsSet')) {
    events.push({ type: 'BluffsSet', characterIds: bluffs });
  }
  if (bag.redHerring !== state.redHerringRole) {
    events.push({ type: 'RedHerringRoleSet', characterId: bag.redHerring });
  }
  // Last: anything else that changes the bag means it isn't this one any more.
  events.push({
    type: 'PreparedBagChosen',
    bagId: bag.id,
    preparedBy: bag.preparedBy,
    preparedByName,
  });
  return events;
}

/**
 * Starting the characters again: everything comes out (bluffs and red herring too) but any
 * Travellers, and whatever a prepared bag brought goes with it.
 */
export function emptyBagEvents(state: GameState, leaving?: PreparedBagContents): GameEvent[] {
  const travellers = travellersIn(state);
  const events = bagEvents(state, {
    characterIds: travellers,
    drunkBelieves: null,
    pinned: effectiveBag(state).pinned.filter((id) => travellers.includes(id)),
  });
  events.push(...fabledEvents(state, [], leaving?.storytellerCharacters));
  if (state.bluffs.length > 0) events.push({ type: 'BluffsSet', characterIds: [] });
  return events;
}

/** Why a prepared bag isn't ready to save yet, or null if it is. */
export function preparedBagProblem(
  script: Script,
  {
    bootlegger,
    stormCatcher,
    playerCount,
    characterIds,
    drunkBelieves,
    storytellerCharacters,
    outsiderChoices,
    bluffs,
    redHerring,
  }: PreparedBagContents,
): string | null {
  if (bootlegger) {
    if (
      !storytellerCharacters.includes('bootlegger') ||
      !validSupplement(script.id, bootlegger, script)
    )
      return 'Check the extra characters and house rules under Bootlegger.';
    script = withSupplement(script, bootlegger);
  }
  const storm = stormIssue(script, storytellerCharacters, stormCatcher);
  if (storm) return storm;
  if (playerCount < MIN_PLAYERS || playerCount > MAX_PLAYERS) {
    return `Bags are for ${MIN_PLAYERS} to ${MAX_PLAYERS} players.`;
  }
  if (characterIds.length !== playerCount) {
    return `Choose ${playerCount} characters (${characterIds.length} so far).`;
  }
  // Some Fabled change the counts (the Sentinel).
  const duplicate = duplicateCharacter(characterIds, storytellerCharacters);
  if (duplicate) return duplicate;
  const legal = legalTeamCounts(
    playerCount,
    characterIds,
    storytellerCharacters,
    script,
    outsiderChoices,
  );
  if (!legal.length) return splitProblem(characterIds, storytellerCharacters);
  const actual = bagCounts(characterIds);
  if (!legal.some((c) => sameCounts(c, actual))) {
    return `The character types don't match ${playerCount} players.`;
  }
  if (characterIds.includes('drunk') && !drunkBelieves) {
    return 'Choose which Townsfolk token goes in instead of the Drunk.';
  }
  if (
    characterIds.includes('drunk') &&
    drunkBelieves &&
    (!script.characterIds.includes(drunkBelieves) ||
      findCharacter(drunkBelieves)?.team !== 'townsfolk' ||
      !bluffAvailable(characterIds, drunkBelieves, storytellerCharacters))
  ) {
    return storytellerCharacters.includes('pope')
      ? 'Choose an absent or duplicated Townsfolk on the script for the Drunk.'
      : 'Choose an absent Townsfolk on the script for the Drunk.';
  }
  if (characterIds.some((id) => !script.characterIds.includes(id))) {
    return "Some of these characters aren't on this script.";
  }
  if (
    new Set(storytellerCharacters).size !== storytellerCharacters.length ||
    storytellerCharacters.some((id) => {
      const team = findCharacter(id)?.team;
      return team !== 'fabled' && team !== 'loric';
    })
  ) {
    return 'Fabled and Loric must each be in once.';
  }
  const withBluffs = bagHasBluffs(playerCount, storytellerCharacters);
  if (withBluffs && bluffs.length < 3) {
    return `Choose the Demon's 3 bluffs (${bluffs.length} so far).`;
  }
  if (bluffs.length > 0) {
    if (!withBluffs) return noBluffsReason(storytellerCharacters);
    if (bluffs.length > 3 || new Set(bluffs).size !== bluffs.length) {
      return 'Choose up to 3 different bluffs.';
    }
    const allowed = bluffChoices(script, characterIds, storytellerCharacters);
    if (bluffs.some((id) => !allowed.includes(id))) {
      if (storytellerCharacters.includes('pope'))
        return 'Choose three different good bluffs that are absent or duplicated.';
      return "Bluffs must be good characters on this script that aren't in the bag.";
    }
  }
  if (characterIds.includes('fortuneteller') && !redHerring) {
    return "Choose the Fortune Teller's red herring.";
  }
  if (
    redHerring &&
    (!fortuneTellerIn(characterIds, drunkBelieves) ||
      !redHerringChoices(characterIds).includes(redHerring))
  ) {
    return 'The red herring must be a good character in the bag, with the Fortune Teller.';
  }
  return null;
}

/**
 * The bluffs a game starts with when it uses a prepared bag: the bag's own if it has any,
 * otherwise whatever the game had. Keep only bluffs allowed with this deal.
 */
export function bluffsFromBag(
  bagBluffs: readonly CharacterId[],
  current: readonly CharacterId[],
  inPlay: readonly CharacterId[],
  extras: readonly string[] = [],
): CharacterId[] {
  return (bagBluffs.length > 0 ? bagBluffs : current).filter((id) =>
    bluffAvailable(inPlay, id, extras),
  );
}

/** The same characters (in any order). */
export function sameCharacters(a: readonly CharacterId[], b: readonly CharacterId[]): boolean {
  return a.length === b.length && [...a].sort().join() === [...b].sort().join();
}

/** The game a prepared bag went into: its characters (not Travellers) and whether it's over. */
export interface BagUse {
  characterIds: readonly CharacterId[];
  finished: boolean;
}

/**
 * What happens to a prepared bag that was used in a game:
 * - "used-up": that game is over with these characters, so the bag is gone.
 * - "in-use": that game is still going with these characters.
 * - "free": the game was deleted or switched to other characters, so it can be used again.
 */
export function preparedBagStatus(
  bag: { characterIds: readonly CharacterId[] },
  use: BagUse | undefined,
): 'used-up' | 'in-use' | 'free' {
  if (!use || !sameCharacters(bag.characterIds, use.characterIds)) return 'free';
  return use.finished ? 'used-up' : 'in-use';
}
