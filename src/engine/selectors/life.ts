import type { Death, Execution, GameState, Phase, PlayerState } from '../model/state';
import type { PlayerId } from '../model/types';
import { appearsAlive, isTraveller, seatedPlayers } from './players';
import { livingForAbilities } from './status';

/** Living players in seat order. */
export function alivePlayers(state: GameState): PlayerState[] {
  return seatedPlayers(state).filter((p) => p.alive);
}

/** Announce the net change to the Town Square. Individual deaths and revivals
 * remain in the history for the Storyteller and for effects that trigger immediately.
 * Hindu still needs a public introduction even when the player never looks dead. */
export function dawnChanges(state: GameState, night: number) {
  const phase = { kind: 'night' as const, night };
  const deaths = deathsDuring(state, phase);
  const returns = state.resurrections.filter((r) => samePhase(r.phase, phase));
  const travellers = new Map<PlayerId, string>();
  for (const d of deaths) if (d.hindu?.travellerId) travellers.set(d.playerId, d.hindu.travellerId);
  const here = new Set(state.seating);
  const before = new Set(state.deadAtDusk);
  const died = [...new Set(deaths.map((d) => d.playerId))].filter(
    (id) => here.has(id) && !before.has(id) && !appearsAlive(state.players[id]!),
  );
  const back = [...new Set(returns.map((r) => r.playerId))].filter(
    (id) =>
      here.has(id) && before.has(id) && appearsAlive(state.players[id]!) && !travellers.has(id),
  );
  return { died, back, travellers, hadDeaths: deaths.length > 0 };
}

/**
 * How many players are alive. Travellers count for some rules (the Mayor) but not others (the
 * Scarlet Woman, evil's "2 alive" win), so callers say which.
 */
export function aliveCount(state: GameState, { travellers }: { travellers: boolean }): number {
  return alivePlayers(state).filter((p) => travellers || !isTraveller(p)).length;
}

/** Public votes follow the town square, abilities check registration right now,
 * and the ordinary evil win uses actual lives, even for a hidden Zombuul. */
export function livingCounts(state: GameState, forRule: 'vote' | 'ability' | 'win') {
  const here = seatedPlayers(state);
  const living =
    forRule === 'ability'
      ? livingForAbilities(state)
      : here.filter((p) => (forRule === 'win' ? p.alive : appearsAlive(p)));
  const travellers = living.filter(isTraveller).length;
  return {
    alive: living.length,
    travellers,
    nonTravellers: living.length - travellers,
    hasTravellers: here.some(isTraveller),
  };
}

export function samePhase(a: Phase, b: Phase): boolean {
  if (a.kind === 'setup' || b.kind === 'setup') return a.kind === b.kind;
  if (a.kind === 'night' && b.kind === 'night') return a.night === b.night;
  if (a.kind === 'day' && b.kind === 'day') return a.day === b.day;
  return false;
}

/** Deaths during a particular night or day, e.g. to announce at dawn. */
export function deathsDuring(state: GameState, phase: Phase): Death[] {
  return state.deaths.filter((d) => samePhase(d.phase, phase));
}

/**
 * Alive as far as the players know. By day, that's whoever appears alive. At night it's whoever
 * appeared alive at dusk: who dies in the night, and anyone who comes back to life, is only
 * announced at dawn.
 */
export function publiclyAlive(state: GameState, player: PlayerState): boolean {
  return state.phase.kind === 'night'
    ? !state.deadAtDusk.includes(player.id)
    : appearsAlive(player);
}

/**
 * The game as the player holding the phone knows it, for the circle they see and the picks they
 * may make: who's alive is what they know (`publiclyAlive`), and the dead-looking Zombuul is
 * simply dead. They know about themself (the Ravenkeeper knows they died), and about anyone
 * they've been told about tonight (`toldAbout`).
 */
export function asSeenBy(
  state: GameState,
  viewerId: PlayerId,
  toldAbout: readonly PlayerId[] = [],
): GameState {
  return withAlive(state, (p) =>
    p.id === viewerId || toldAbout.includes(p.id) ? appearsAlive(p) : publiclyAlive(state, p),
  );
}

/** The game once tonight's news is out: everyone as they appear now. */
export function asAnnounced(state: GameState): GameState {
  return withAlive(state, appearsAlive);
}

function withAlive(state: GameState, alive: (player: PlayerState) => boolean): GameState {
  const players: Record<PlayerId, PlayerState> = {};
  for (const p of Object.values(state.players)) {
    players[p.id] = { ...p, alive: alive(p), registersDead: false };
  }
  return { ...state, players };
}

/** That day's execution, if there was one. */
export function executionOn(state: GameState, day: number): Execution | undefined {
  return state.executions.find((e) => e.day === day);
}
