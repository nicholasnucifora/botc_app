import { getCharacter } from '../../data/characters';
import { characterModule } from '../characters/registry';
import type { Script } from '../../data/scripts';
import type { GameState, PlayerState } from '../model/state';
import type { CharacterId, PlayerId } from '../model/types';
import { alignmentOf, characterOf, isTraveller, seatedPlayers } from '../selectors/players';
import { startingEvilInfo } from '../selectors/storyteller';
import { masterNightOrder, orderNightSteps, type NightKind } from './nightOrder';

export type NightStepKind =
  | 'dusk'
  | 'minioninfo'
  | 'demoninfo'
  | 'travellerinfo'
  | 'character'
  | 'youare'
  /** A Fabled or Loric's slot: the Storyteller does it, nobody is woken by the app. */
  | 'storyteller'
  | 'dawn';

export interface NightStep {
  /** Unique within the night: the character id, or the special step's name. */
  id: string;
  kind: NightStepKind;
  /**
   * For character steps: the character that wakes (the Drunk wakes as their believed one). For
   * "you are" steps: the character they've become.
   */
  characterId?: CharacterId;
  /** The players woken for this step. */
  actorIds: PlayerId[];
}

/**
 * Evil Travellers learn who the Demon is. The night sheet has no slot for it, so the app does
 * it straight after the Demon's first-night info.
 */
const TRAVELLER_INFO_AFTER = ['demoninfo', 'minioninfo', 'dusk'];

/**
 * Tonight's steps in the official order: only characters in play, alive and awake tonight.
 * See docs/RULES_TROUBLE_BREWING.md §2.
 */
export function buildNightPlan(state: GameState, script: Script, night: number): NightStep[] {
  const kind: NightKind = night === 1 ? 'first' : 'other';
  const players = seatedPlayers(state);
  const info = evilTeam(state);
  const steps = new Map<string, NightStep>();
  const add = (step: NightStep) => steps.set(step.id, step);

  add({ id: 'dusk', kind: 'dusk', actorIds: [] });
  add({ id: 'dawn', kind: 'dawn', actorIds: [] });

  if (night === 1) {
    if (startingEvilInfo(state)) {
      if (info.minions.length > 0) {
        add({ id: 'minioninfo', kind: 'minioninfo', actorIds: info.minions.map((p) => p.id) });
      }
      if (info.demon) add({ id: 'demoninfo', kind: 'demoninfo', actorIds: [info.demon.id] });
    }
  }

  // Each player wakes as the character they believe they are: while alive, unless their
  // character says otherwise (e.g. the Ravenkeeper, the night they die).
  for (const player of players) {
    const wakesAs = player.believedCharacterId;
    if (!wakesAs) continue;
    const wakes = characterModule(wakesAs).wakes;
    if (wakes ? !wakes({ state, night, player }) : !player.alive) continue;
    add({ id: wakesAs, kind: 'character', characterId: wakesAs, actorIds: [player.id] });
  }

  // Fabled and Loric with a slot in the night order (e.g. the Toymaker, Storm Catcher).
  for (const id of state.storytellerCharacters) {
    add({ id, kind: 'storyteller', characterId: id, actorIds: [] });
  }

  // Became the Demon by day (the Scarlet Woman): told at the slot of the ability that did it.
  const order = masterNightOrder(kind, script);
  const changedByDay = state.characterChanges.filter(
    (c) => c.phase.kind === 'day' && c.phase.day === night - 1 && state.players[c.playerId]?.alive,
  );
  for (const change of changedByDay) {
    const id = order.includes(change.cause) ? change.cause : `youare-${change.playerId}`;
    add({ id, kind: 'youare', characterId: change.to, actorIds: [change.playerId] });
  }

  const ordered = orderNightSteps(steps.keys(), order).map((id) => steps.get(id)!);
  // Anything without a slot of its own goes straight after dusk.
  for (const step of steps.values()) {
    if (!ordered.includes(step) && step.kind === 'youare') ordered.splice(1, 0, step);
  }

  // Became the Demon tonight (a starpass): told straight after the Demon's step.
  for (const change of state.characterChanges) {
    if (change.phase.kind !== 'night' || change.phase.night !== night) continue;
    if (!state.players[change.playerId]?.alive) continue;
    const after = ordered.findIndex((s) => s.id === change.to);
    ordered.splice(after >= 0 ? after + 1 : ordered.length - 1, 0, {
      id: `youare-${change.playerId}`,
      kind: 'youare',
      characterId: change.to,
      actorIds: [change.playerId],
    });
  }

  if (night === 1 && info.evilTravellers.length > 0 && info.demon) {
    const after = TRAVELLER_INFO_AFTER.map((id) => ordered.findIndex((s) => s.id === id)).find(
      (i) => i >= 0,
    )!;
    ordered.splice(after + 1, 0, {
      id: 'travellerinfo',
      kind: 'travellerinfo',
      actorIds: info.evilTravellers.map((p) => p.id),
    });
  }
  return ordered;
}

/** The first step of the night that hasn't been completed, or undefined when only dawn is left. */
export function currentStep(state: GameState, plan: readonly NightStep[], night: number) {
  const done = new Set(state.completedSteps.filter((s) => s.night === night).map((s) => s.stepId));
  return plan.find((s) => !done.has(s.id));
}

export interface EvilTeam {
  demon: PlayerState | undefined;
  minions: PlayerState[];
  evilTravellers: PlayerState[];
}

export function evilTeam(state: GameState): EvilTeam {
  const players = seatedPlayers(state);
  const demons = players.filter((p) => characterOf(p)?.team === 'demon');
  return {
    // After a starpass the old Demon is still a (dead) Imp: the living one is the Demon.
    demon: demons.find((p) => p.alive) ?? demons[0],
    minions: players.filter((p) => characterOf(p)?.team === 'minion'),
    evilTravellers: players.filter((p) => isTraveller(p) && alignmentOf(p) === 'evil'),
  };
}

/** Display name for a step, e.g. "Fortune Teller", "Minion info". */
export function stepTitle(step: NightStep): string {
  switch (step.kind) {
    case 'dusk':
      return 'Dusk';
    case 'dawn':
      return 'Dawn';
    case 'minioninfo':
      return 'Minion info';
    case 'demoninfo':
      return 'Demon info';
    case 'travellerinfo':
      return 'Evil Travellers';
    case 'character':
    case 'storyteller':
      return getCharacter(step.characterId!).name;
    case 'youare':
      return `New ${getCharacter(step.characterId!).name}`;
  }
}
