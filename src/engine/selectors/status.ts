import { findCharacter } from '../../data/characters';
import { actsAs, nearestTownsfolk, seatedPlayers } from './players';
import type { GameState, PlayerState, Reminder } from '../model/state';
import type { CharacterId, PlayerId } from '../model/types';

/**
 * Who is drunk or poisoned, and whose effects are still working. Drunk and poisoned players have
 * no ability, but think they do, and the Storyteller runs them as if they do.
 *
 * Effects (reminders) last while the player who caused them still has that ability: alive (or
 * dead but keeping it), still that character, and not drunk or poisoned themselves. Some last
 * regardless (no source player: the Sweetheart's drunk, the Snake Charmer's poison, used-up
 * abilities). Because drunkenness can cancel other drunkenness, this is worked out repeatedly
 * until it settles. See docs/RULES_SECTS_AND_VIOLETS.md §1.2.
 */
export interface AbilityStatus {
  /** They are the Drunk character (they think they're a Townsfolk). */
  isTheDrunk: boolean;
  /** Drunk for any reason (the Drunk, the Sweetheart, the Philosopher). */
  drunk: boolean;
  /** The reminder making them drunk, if it's an effect rather than being the Drunk. */
  drunkBy: Reminder | null;
  /** The reminder poisoning them, if any. */
  poisonedBy: Reminder | null;
  /**
   * The Barista made them sober & healthy, or they're the Beggar ("You are sober & healthy"):
   * nothing else applies, and their info is true.
   */
  soberAndHealthy: boolean;
}

/** Check the information-giving ability, including one the Apprentice has gained. */
export function vortoxAffects(state: GameState, player: PlayerState): boolean {
  const ability = abilityOf(state, player);
  return (
    !!ability &&
    findCharacter(ability)?.team === 'townsfolk' &&
    !abilityStatus(state, player.id).soberAndHealthy &&
    !monkProtected(state, player.id) &&
    vortoxWorks(state)
  );
}

interface Computed {
  /** Sober and healthy, per player. */
  works: Map<PlayerId, boolean>;
  /** Reminders in effect (stored ones and worked-out ones like the No Dashii's poison). */
  active: Reminder[];
}

const cache = new WeakMap<GameState, Computed>();

function computed(state: GameState): Computed {
  const hit = cache.get(state);
  if (hit) return hit;
  const players = Object.values(state.players);
  let works = new Map(players.map((p) => [p.id, true]));
  let result: Computed = { works, active: [] };
  // Resolve an ordinary chain as far as it runs. A repeated set of working
  // abilities needs a separate ruling for the players in the loop.
  const rounds: Computed[] = [];
  const held = new Map<PlayerId, Reminder>();
  const same = (a: Computed['works'], b: Computed['works']) =>
    players.every((p) => a.get(p.id) === b.get(p.id));
  for (let round = 0; round < 2 * players.length + 4; round++) {
    const effects = [
      ...state.reminders.filter((r) => effectOn(state, r, works)),
      ...noDashiiPoison(state, works),
      ...newPhilosopherHolders(state, works),
    ];
    // Keep a continuous poison aimed at its original neighbour. Safety
    // suppresses the effect, so it can resume when the Monk stops protecting.
    const active = effects.filter(
      (r) => !demonPoison(r) || !blocksPoison(state, r.playerId, effects, works),
    );
    for (const r of held.values()) if (!active.some((a) => a.id === r.id)) active.push(r);
    const next = new Map(players.map((p) => [p.id, soberAndHealthy(p, active)]));
    result = { works: next, active };
    if (same(next, works)) break;
    const repeated = rounds.findIndex((r) => same(r.works, next));
    if (repeated >= 0) {
      const size = held.size;
      for (const link of loopEffects(players, rounds.slice(repeated)))
        held.set(link.playerId, link);
      if (held.size === size) break;
      rounds.length = 0;
    } else rounds.push(result);
    works = next;
  }
  cache.set(state, result);
  return result;
}

/** Only keep impairment on the cycle itself. A second No Dashii neighbour
 * can fluctuate too, but has no path back to the Demon. The next event
 * recomputes everything, including when a death or seat swap breaks a loop. */
function loopEffects(players: PlayerState[], rounds: Computed[]) {
  const changing = players.filter((p) =>
    rounds.some((r) => r.works.get(p.id) !== rounds[0]!.works.get(p.id)),
  );
  const links: Reminder[] = [];
  for (const { active, works } of rounds) {
    for (const p of changing) {
      if (works.get(p.id)) continue;
      for (const r of active) {
        if (r.playerId === p.id && (r.label === 'Drunk' || r.label === 'Poisoned')) links.push(r);
      }
      const song = minstrelDrunk(p, active);
      if (song) links.push({ ...song, id: song.id + '-' + p.id, playerId: p.id, label: 'Drunk' });
    }
  }
  function reaches(start: PlayerId, end: PlayerId, seen: Set<PlayerId>): boolean {
    if (start === end) return true;
    if (seen.has(start)) return false;
    seen.add(start);
    return links.some((r) => r.sourcePlayerId === start && reaches(r.playerId, end, seen));
  }
  return links.filter((r) => r.sourcePlayerId && reaches(r.playerId, r.sourcePlayerId, new Set()));
}

function demonPoison(r: Reminder) {
  return (
    r.label === 'Poisoned' &&
    !!r.sourceCharacterId &&
    findCharacter(r.sourceCharacterId)?.team === 'demon'
  );
}

function monkSafety(r: Reminder) {
  return r.label === 'Safe' && r.sourceCharacterId === 'monk';
}

export function monkProtected(state: GameState, playerId: PlayerId) {
  return remindersOn(state, playerId).some(monkSafety);
}

// During status calculation we cannot query the finished status again.
// Evaluate the Soldier without the very poison their ability would stop.
function blocksPoison(
  state: GameState,
  id: PlayerId,
  effects: Reminder[],
  works: ReadonlyMap<PlayerId, boolean>,
) {
  if (effects.some((r) => r.playerId === id && monkSafety(r))) return true;
  const p = state.players[id];
  if (!p || !keepsAbility(state, p, works)) return false;
  const failed = effects.some(
    (r) => r.playerId === id && r.sourceCharacterId === 'philosopher' && r.label === 'No Ability',
  );
  const ability = failed ? p.characterId : (p.gainedAbility ?? p.characterId);
  return (
    ability === 'soldier' &&
    soberAndHealthy(
      p,
      effects.filter((r) => !demonPoison(r)),
    )
  );
}

function soberAndHealthy(player: PlayerState, active: readonly Reminder[]): boolean {
  const on = active.filter((r) => r.playerId === player.id);
  // The Barista can require true information but cannot grant a missing ability.
  if (player.characterId === 'drunk') return false;
  if (on.some(isBaristaSober) || player.characterId === 'beggar') return true;
  if (minstrelDrunk(player, active)) return false;
  return !on.some((r) => r.label === 'Drunk' || r.label === 'Poisoned');
}

/**
 * The Minstrel: after a Minion is executed, everyone else (not Travellers) is drunk until dusk
 * tomorrow. One reminder on the Minstrel stands for all of them.
 */
function minstrelDrunk(player: PlayerState, active: readonly Reminder[]): Reminder | null {
  const team = player.characterId ? findCharacter(player.characterId)?.team : undefined;
  if (team === 'traveller') return null;
  return (
    active.find(
      (r) =>
        r.sourceCharacterId === 'minstrel' &&
        r.label === 'Everyone Is Drunk' &&
        r.playerId !== player.id,
    ) ?? null
  );
}

function isBaristaSober(r: Reminder): boolean {
  return r.sourceCharacterId === 'barista' && r.label === 'Sober & Healthy';
}

/** A copied role may enter play later or move to a new player. Reuse the
 * original marker when possible so the grimoire never shows two. */
function newPhilosopherHolders(
  state: GameState,
  works: ReadonlyMap<PlayerId, boolean>,
): Reminder[] {
  const active: Reminder[] = [];
  for (const source of Object.values(state.players)) {
    if (
      source.gainedBy !== 'philosopher' ||
      !source.gainedAbility ||
      !works.get(source.id) ||
      !keepsAbility(state, source, works)
    )
      continue;
    const markers = state.reminders.filter(
      (r) => r.sourceCharacterId === 'philosopher' && r.playerId === source.id,
    );
    if (markers.some((r) => r.label === 'No Ability')) continue;
    for (const id of state.seating) {
      if (id === source.id || state.players[id]?.characterId !== source.gainedAbility) continue;
      if (
        state.reminders.some(
          (r) =>
            r.sourceCharacterId === 'philosopher' &&
            r.sourcePlayerId === source.id &&
            r.playerId === id &&
            r.label === 'Drunk',
        )
      )
        continue;
      active.push({
        id: `philosopher-${source.id}-${id}`,
        sourceCharacterId: 'philosopher',
        playerId: id,
        label: 'Drunk',
        sourcePlayerId: source.id,
        phase: state.phase,
        expires: 'never',
      });
    }
  }
  return active;
}

/** Whether a stored reminder is in effect, given who is currently sober and healthy. */
function effectOn(state: GameState, r: Reminder, works: ReadonlyMap<PlayerId, boolean>): boolean {
  if (r.linkedMinionId && !nearestTownsfolk(state, r.linkedMinionId).includes(r.playerId))
    return false;
  if (!r.sourcePlayerId) return true;
  const source = state.players[r.sourcePlayerId];
  if (!source) return false;
  if (
    r.sourceCharacterId === 'philosopher' &&
    r.label === 'Drunk' &&
    source.gainedAbility !== state.players[r.playerId]?.characterId
  )
    return false;
  // Theirs, or one they gained: an Apprentice who's the Philosopher still makes someone drunk.
  const sameCharacter =
    source.characterId === r.sourceCharacterId ||
    source.gainedAbility === r.sourceCharacterId ||
    source.gainedBy === r.sourceCharacterId;
  if (!sameCharacter || !keepsAbility(state, source, works)) return false;
  // The Minstrel's token sits on its source but applies only to other players.
  if (r.sourceCharacterId === 'minstrel' && r.label === 'Everyone Is Drunk')
    return works.get(source.id) === true;
  // Being the drunk one disables both Innkeeper protections, including their own.
  if (r.sourceCharacterId === 'innkeeper' && r.label === 'Safe')
    return works.get(source.id) === true;
  // A player's effect on themself doesn't switch itself off (a self-poisoning Poisoner).
  return r.playerId === source.id || works.get(source.id) === true;
}

/** Alive, or dead but keeping their ability (Vigormortis's Minions, the Bone Collector). */
function keepsAbility(
  state: GameState,
  player: PlayerState,
  works: ReadonlyMap<PlayerId, boolean>,
): boolean {
  if (player.alive) return true;
  return state.reminders.some((r) => {
    if (r.playerId !== player.id || r.label !== 'Has Ability') return false;
    // The Bone Collector's, in a game saved before it ended when the Bone Collector dies.
    if (!r.sourcePlayerId) return true;
    const source = state.players[r.sourcePlayerId];
    return (
      !!source &&
      source.alive &&
      source.characterId === r.sourceCharacterId &&
      works.get(source.id) === true
    );
  });
}

/**
 * The No Dashii poisons its nearest Townsfolk in each direction, alive or dead, skipping
 * everyone else. Worked out live, so it moves as soon as neighbours change.
 */
function noDashiiPoison(state: GameState, works: ReadonlyMap<PlayerId, boolean>): Reminder[] {
  const poison: Reminder[] = [];
  for (const id of state.seating) {
    const player = state.players[id]!;
    if (player.characterId !== 'nodashii' || !player.alive || works.get(id) !== true) continue;
    for (const other of nearestTownsfolk(state, id)) {
      poison.push({
        id: `nodashii-${id}-${other}`,
        phase: { kind: 'setup' },
        playerId: other,
        label: 'Poisoned',
        sourceCharacterId: 'nodashii',
        sourcePlayerId: id,
        expires: 'never',
      });
    }
  }
  return poison;
}

/** The Pukka token is gone. Only the clue from that death keeps its effect. */
export function pukkaDeathClue(state: GameState, p: PlayerState) {
  if (p.alive || state.phase.kind !== 'night') return false;
  const role = actsAs(p);
  if (role !== 'sage' && role !== 'ravenkeeper') return false;
  const death = state.deaths.findLast((d) => d.playerId === p.id);
  return !!(
    death?.pukkaClue &&
    death[role] &&
    death.phase.kind === 'night' &&
    death.phase.night === state.phase.night
  );
}

export function abilityStatus(state: GameState, playerId: PlayerId): AbilityStatus {
  const player = state.players[playerId];
  const active = computed(state).active;
  const on = active.filter((r) => r.playerId === playerId);
  const soberAndHealthy = on.some(isBaristaSober) || player?.characterId === 'beggar';
  const isTheDrunk = player?.characterId === 'drunk';
  const drunkBy = soberAndHealthy
    ? null
    : (on.find((r) => r.label === 'Drunk') ?? (player ? minstrelDrunk(player, active) : null));
  return {
    isTheDrunk,
    drunk: !soberAndHealthy && (isTheDrunk || drunkBy !== null),
    drunkBy,
    poisonedBy: soberAndHealthy ? null : (on.find((r) => r.label === 'Poisoned') ?? null),
    soberAndHealthy,
  };
}

/** A poisoned or drunk choice cannot take effect after the player sobers up. */
export function failedGain(state: GameState, playerId: PlayerId): boolean {
  return (
    state.players[playerId]?.gainedBy === 'philosopher' &&
    abilityUsed(state, playerId, 'philosopher')
  );
}

/**
 * Why a player's ability isn't working, phrased for Storyteller notes ("they're the Drunk",
 * "they're drunk", "they're poisoned"), or null if it works.
 */
export function impairment(state: GameState, playerId: PlayerId): string | null {
  const status = abilityStatus(state, playerId);
  if (failedGain(state, playerId))
    return "they're acting without the ability they chose while drunk or poisoned";
  if (status.isTheDrunk) return "they're the Drunk";
  if (status.drunk) return "they're drunk";
  return status.poisonedBy ? "they're poisoned" : null;
}

/** True when the player is sober and healthy, so their ability works (if they have one). */
export function abilityWorks(state: GameState, playerId: PlayerId): boolean {
  return computed(state).works.get(playerId) ?? true;
}

/** For private ability checks only. An impaired Zombuul cannot misregister,
 * but the public life token stays flipped until an actual revival. */
export function registersAlive(state: GameState, player: PlayerState): boolean {
  return (
    player.alive &&
    !(
      player.registersDead &&
      !player.freshZombuul &&
      player.characterId === 'zombuul' &&
      abilityWorks(state, player.id)
    )
  );
}

export function livingForAbilities(state: GameState): PlayerState[] {
  return seatedPlayers(state).filter((p) => registersAlive(state, p));
}

/**
 * Whether the player has an ability at all: alive, or dead but keeping it (killed by the
 * Vigormortis as a Minion, or chosen by the Bone Collector). Some abilities work when dead by
 * their own wording (Ravenkeeper, Recluse, Klutz…); their modules handle that.
 */
export function hasAbility(state: GameState, playerId: PlayerId): boolean {
  const player = state.players[playerId];
  return !!player && keepsAbility(state, player, computed(state).works);
}

/**
 * Whether a reminder is in effect: the player whose ability placed it still has that ability
 * and it's working. (E.g. the Poisoner dies or becomes the Imp: their poison ends.)
 */
export function reminderActive(state: GameState, reminder: Reminder): boolean {
  return computed(state).active.some((r) => r.id === reminder.id);
}

/** Reminders in effect on a player, including worked-out ones (the No Dashii's poison). */
export function remindersOn(state: GameState, playerId: PlayerId): Reminder[] {
  return computed(state).active.filter((r) => r.playerId === playerId);
}

/**
 * The character whose ability a player really has: one they gained (the Philosopher's choice,
 * the Apprentice's), else their own. The Drunk has the Drunk's, not the Townsfolk they think
 * they are. A Philosopher who chose while drunk or poisoned only thinks they gained one. Whether
 * it works right now is `abilityWorks`. See `actsAs` for what they think they have.
 */
export function abilityOf(state: GameState, player: PlayerState): CharacterId | null {
  return player.gainedAbility && !abilityUsed(state, player.id, 'philosopher')
    ? player.gainedAbility
    : player.characterId;
}

/** A once-per-game ability (Slayer, Virgin) is marked used with that character's "No Ability" reminder. */
export function abilityUsed(
  state: GameState,
  playerId: PlayerId,
  characterId: CharacterId,
): boolean {
  return usesLeft(state, playerId, characterId) === 0;
}

/**
 * How many more times a once-per-game ability can be used: 1 if it hasn't been, else 0. Until
 * dusk, two things change that. The Bone Collector gives a dead player their ability back, and
 * one they've used can be used again. The Barista's "works twice" means one that hasn't been used
 * can be used twice, and one that has, once more. See docs/RULES_SECTS_AND_VIOLETS.md §4.
 */
export function usesLeft(state: GameState, playerId: PlayerId, characterId: CharacterId): number {
  const on = remindersOn(state, playerId);
  let uses = on.filter((r) => r.sourceCharacterId === characterId && r.label === 'No Ability');
  // The Philosopher's means they chose while drunk or poisoned, so gained nothing.
  if (characterId === 'philosopher') return uses.length > 0 ? 0 : 1;
  const at = (r: Reminder) => state.reminders.indexOf(r);
  const regained = on.find(
    (r) => r.sourceCharacterId === 'bonecollector' && r.label === 'Has Ability',
  );
  if (regained) uses = uses.filter((r) => at(r) > at(regained));
  const twice = on.find((r) => isActsTwice(r) && !bonusSpentOnChoice(state, playerId, r));
  if (!twice) return uses.length > 0 ? 0 : 1;
  const before = uses.filter((r) => at(r) < at(twice)).length;
  return Math.max(0, (before > 0 ? 1 : 2) - (uses.length - before));
}

/** A second Philosopher pick uses the bonus. It does not double the new ability too. */
function bonusSpentOnChoice(state: GameState, id: string, bonus: Reminder) {
  const p = state.players[id];
  return (
    p?.gainedBy === 'philosopher' &&
    bonus.phase.kind === 'night' &&
    p.gainedNight === bonus.phase.night
  );
}

/** The Barista made their ability work twice, until dusk. */
export function isActsTwice(r: Reminder): boolean {
  return r.sourceCharacterId === 'barista' && r.label === 'Acts Twice';
}

/** Their ability works twice right now (the Barista's, with the Barista's ability working). */
export function actsTwice(state: GameState, playerId: PlayerId): boolean {
  return remindersOn(state, playerId).some(
    (r) => isActsTwice(r) && !bonusSpentOnChoice(state, playerId, r),
  );
}

/** The Vortox is alive with its ability working: Townsfolk info is false. */
export function vortoxWorks(state: GameState): boolean {
  return Object.values(state.players).some(
    (p) => p.characterId === 'vortox' && p.alive && abilityWorks(state, p.id),
  );
}

/**
 * The Witch's curse on a player works: placed by a Witch whose ability works, and more than 3
 * players alive ("If just 3 players live, you lose this ability").
 */
export function witchCurse(state: GameState, playerId: PlayerId, casterId?: PlayerId): boolean {
  return (
    livingForAbilities(state).length > 3 &&
    remindersOn(state, playerId).some(
      (r) =>
        r.label === 'Cursed' &&
        r.sourceCharacterId === 'witch' &&
        (!casterId || !r.sourcePlayerId || r.sourcePlayerId === casterId),
    )
  );
}
