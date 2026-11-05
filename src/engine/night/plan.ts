import { findCharacter, getCharacter } from '../../data/characters';
import { characterModule } from '../characters/registry';
import type { Script } from '../../data/scripts';
import type { GameState, PlayerState } from '../model/state';
import type { CharacterId, PlayerId } from '../model/types';
import { deathsDuring, samePhase } from '../selectors/life';
import { alignmentOf, characterOf, isTraveller, seatedPlayers } from '../selectors/players';
import { abilityWorks, hasAbility } from '../selectors/status';
import { startingEvilInfo } from '../selectors/storyteller';
import { masterNightOrder, type NightKind } from './nightOrder';

export type NightStepKind =
  | 'dusk'
  | 'minioninfo'
  | 'demoninfo'
  | 'travellerinfo'
  | 'character'
  | 'youare'
  /**
   * A player is woken because another character chose them, and told what it means: the
   * Cerenovus's madness, the Barista's gift.
   */
  | 'told'
  /** A Fabled or Loric's slot: the Storyteller does it, nobody is woken by the app. */
  | 'storyteller'
  | 'dawn';

export interface NightStep {
  /** Unique within the night: the character id, or the special step's name. */
  id: string;
  kind: NightStepKind;
  /**
   * For character steps: the character that wakes (the Drunk wakes as their believed one). For
   * "you are" steps: the character they've become. For "told" steps: the character that chose
   * them.
   */
  characterId?: CharacterId;
  /** The players woken for this step. */
  actorIds: PlayerId[];
  /** "Told" steps: the character token shown (the Cerenovus's: who they must be mad about). */
  shownCharacterId?: CharacterId;
  /** "Told" steps: what to tell them. */
  message?: string;
  /**
   * A Demon chosen by the Exorcist: they don't wake tonight. Only what happens without them
   * (the Pukka's poisoned player dying…) is run.
   */
  asleep?: boolean;
}

/**
 * Evil Travellers learn who the Demon is. The night sheet has no slot for it, so the app does
 * it straight after the Demon's first-night info.
 */
const TRAVELLER_INFO_AFTER = ['demoninfo', 'minioninfo', 'dusk'];

/**
 * Tonight's steps in the official order: only characters in play, with an ability, and awake
 * tonight. See docs/RULES_TROUBLE_BREWING.md §2 and docs/RULES_SECTS_AND_VIOLETS.md §1.7.
 */
export function buildNightPlan(state: GameState, script: Script, night: number): NightStep[] {
  const kind: NightKind = night === 1 ? 'first' : 'other';
  const order = masterNightOrder(kind, script);
  const players = seatedPlayers(state);
  const info = evilTeam(state);
  /** Steps with the night-order slot each one goes in. */
  const slotted: Array<{ step: NightStep; slot: string }> = [];
  const add = (step: NightStep, slot = step.id) => {
    if (!slotted.some((s) => s.step.id === step.id)) slotted.push({ step, slot });
  };

  add({ id: 'dusk', kind: 'dusk', actorIds: [] });

  if (night === 1) {
    if (startingEvilInfo(state)) {
      if (info.minions.length > 0) {
        add({ id: 'minioninfo', kind: 'minioninfo', actorIds: info.minions.map((p) => p.id) });
      }
      if (info.demon) add({ id: 'demoninfo', kind: 'demoninfo', actorIds: [info.demon.id] });
    }
  }

  // Each player wakes as the character they believe they are (or the ability the Philosopher
  // gained): while they have an ability, unless their character says otherwise (e.g. the
  // Ravenkeeper, the night they die).
  for (const player of players) {
    // The Lunatic thinks they're the Demon, but wakes at the Lunatic's own time.
    const wakesAs =
      player.gainedAbility ??
      (player.characterId === 'lunatic' ? 'lunatic' : player.believedCharacterId);
    if (!wakesAs) continue;
    const module = characterModule(wakesAs);
    const ctx = { state, night, player };
    if (module.wakes ? !module.wakes(ctx) : !hasAbility(state, player.id)) continue;
    // A Philosopher who gained an ability with nothing to do at night (the Savant, the Artist)
    // has no reason to wake.
    if (player.gainedAbility && !module.night && !module.firstNight) continue;
    const actorIds = module.actors?.(ctx) ?? [player.id];
    const step: NightStep = { id: wakesAs, kind: 'character', characterId: wakesAs, actorIds };
    if (player.gainedAbility) {
      // The Philosopher (or Apprentice) wakes when that character would; it may be in play too.
      add(
        { ...step, id: `${wakesAs}-${player.characterId}` },
        gainedSlot(state, order, night, player),
      );
    } else {
      add(step);
    }
  }

  // The Barber died today or tonight: the Demon may swap 2 players' characters.
  const barberDemons = barberActors(state, night);
  if (barberDemons.length > 0) {
    add({ id: 'barber', kind: 'character', characterId: 'barber', actorIds: barberDemons });
  }

  // Fabled and Loric with a slot in the night order (e.g. the Toymaker, Storm Catcher).
  for (const id of state.storytellerCharacters) {
    add({ id, kind: 'storyteller', characterId: id, actorIds: [] });
  }

  // Became the Demon by day (the Scarlet Woman): told at the slot of the ability that did it.
  const unslotted: NightStep[] = [];
  const changedByDay = state.characterChanges.filter(
    (c) => c.phase.kind === 'day' && c.phase.day === night - 1 && state.players[c.playerId]?.alive,
  );
  for (const change of changedByDay) {
    const step: NightStep = {
      id: order.includes(change.cause) ? change.cause : `youare-${change.playerId}`,
      kind: 'youare',
      characterId: change.to,
      actorIds: [change.playerId],
    };
    if (order.includes(change.cause)) add(step);
    else unslotted.push(step);
  }

  const exorcised = exorcisedDemon(state, night);
  const ordered = slotted
    .map((s) => ({ ...s, at: order.indexOf(s.slot) }))
    .filter((s) => s.at >= 0)
    .sort((a, b) => a.at - b.at)
    .map((s) =>
      exorcised &&
      s.step.kind === 'character' &&
      s.step.actorIds.includes(exorcised) &&
      findCharacter(s.step.characterId!)?.team === 'demon'
        ? { ...s.step, asleep: true }
        : s.step,
    );
  // Anything without a slot of its own goes straight after dusk.
  ordered.splice(1, 0, ...unslotted);

  // Changed character tonight (a starpass, the Snake Charmer, the Pit-Hag, the Barber, the Fang
  // Gu): told straight after the step that did it. Anyone chosen by the Cerenovus or the
  // Barista is told too.
  const told = new Set<string>();
  for (const step of toldTonight(state, night)) {
    let at = step.after.map((id) => ordered.findIndex((s) => s.id === id)).find((i) => i >= 0);
    // After the step that caused it, and after anyone already told about that step.
    if (at === undefined) at = ordered.length - 1;
    while (at + 1 < ordered.length && told.has(ordered[at + 1]!.id)) at++;
    ordered.splice(at + 1, 0, step.step);
    told.add(step.step.id);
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
  ordered.push({ id: 'dawn', kind: 'dawn', actorIds: [] });
  return ordered;
}

/**
 * Where a Philosopher (or Apprentice) wakes with their gained ability: that character's slot.
 * A first-night-only ability gained on a later night is used straight after it was gained.
 */
function gainedSlot(
  state: GameState,
  order: readonly string[],
  night: number,
  player: PlayerState,
): string {
  const gained = player.gainedAbility!;
  if (order.includes(gained) || night === 1) return gained;
  const gainedTonight = state.completedSteps.some(
    (s) => s.night === night && s.stepId === player.characterId && s.result.kind !== 'declined',
  );
  return gainedTonight ? player.characterId! : gained;
}

/**
 * The Demon the Exorcist chose tonight (with the Exorcist's ability working): they don't wake
 * to attack. Null if none.
 */
export function exorcisedDemon(state: GameState, night: number): PlayerId | null {
  if (night === 1) return null;
  const step = state.completedSteps.find(
    (s) => s.night === night && s.stepId === 'exorcist' && s.result.kind === 'choice',
  );
  const chosen = step?.result.kind === 'choice' ? step.result.playerIds[0] : undefined;
  const exorcist = seatedPlayers(state).find(
    (p) => (p.gainedAbility ?? p.believedCharacterId) === 'exorcist',
  );
  if (!chosen || !exorcist || !abilityWorks(state, exorcist.id)) return null;
  const target = state.players[chosen];
  return target && characterOf(target)?.team === 'demon' ? chosen : null;
}

/** The Demons who act for a Barber who died today or tonight (with their ability working). */
function barberActors(state: GameState, night: number): PlayerId[] {
  if (night === 1) return [];
  const barberDied = [
    ...deathsDuring(state, { kind: 'day', day: night - 1 }),
    ...deathsDuring(state, { kind: 'night', night }),
  ].some((d) => {
    const player = state.players[d.playerId];
    return player?.characterId === 'barber' && abilityWorks(state, player.id);
  });
  if (!barberDied) return [];
  return seatedPlayers(state)
    .filter((p) => p.alive && characterOf(p)?.team === 'demon')
    .map((p) => p.id);
}

/** Steps for players told something tonight, and the steps each one could follow (first found). */
function toldTonight(state: GameState, night: number): Array<{ after: string[]; step: NightStep }> {
  const tonight = { kind: 'night' as const, night };
  const steps: Array<{ after: string[]; step: NightStep }> = [];
  const seen = new Map<PlayerId, number>();
  state.characterChanges.forEach((change) => {
    if (!samePhase(change.phase, tonight)) return;
    const n = (seen.get(change.playerId) ?? 0) + 1;
    seen.set(change.playerId, n);
    const cause = state.completedSteps[change.afterStep];
    const player = state.players[change.playerId];
    steps.push({
      after: [...(cause?.night === night ? [cause.stepId] : []), change.cause, change.to],
      step: {
        id: n === 1 ? `youare-${change.playerId}` : `youare-${change.playerId}-${n}`,
        kind: 'youare',
        // A new Drunk is shown the Townsfolk they think they are.
        characterId: change.to === 'drunk' ? (player?.believedCharacterId ?? change.to) : change.to,
        actorIds: [change.playerId],
      },
    });
  });
  for (const done of state.completedSteps) {
    if (done.night !== night) continue;
    if (done.stepId === 'cerenovus' && done.result.kind === 'picked') {
      const [target] = done.result.playerIds;
      if (!target || !done.result.characterId) continue;
      const as = getCharacter(done.result.characterId).name;
      steps.push({
        after: ['cerenovus'],
        step: {
          id: 'cerenovus-mad',
          kind: 'told',
          characterId: 'cerenovus',
          shownCharacterId: done.result.characterId,
          actorIds: [target],
          message: `Tomorrow you must be "mad" that you are the ${as}: try to convince everyone of it, or you might be executed.`,
        },
      });
    }
  }
  // The Demon learns who the Exorcist is, and that they don't attack tonight.
  const exorcised = exorcisedDemon(state, night);
  const exorcist = seatedPlayers(state).find(
    (p) => (p.gainedAbility ?? p.believedCharacterId) === 'exorcist',
  );
  if (exorcised && exorcist) {
    steps.push({
      after: ['exorcist'],
      step: {
        id: 'exorcist-told',
        kind: 'told',
        characterId: 'exorcist',
        actorIds: [exorcised],
        message: `${exorcist.name} is the Exorcist. You don't wake to attack tonight.`,
      },
    });
  }
  // The real Demon learns who the Lunatic chose.
  for (const done of state.completedSteps) {
    if (done.night !== night || done.stepId !== 'lunatic' || night === 1) continue;
    if (done.result.kind !== 'choice' && done.result.kind !== 'declined') continue;
    const lunatic = seatedPlayers(state).find((p) => p.characterId === 'lunatic');
    const demons = seatedPlayers(state).filter((p) => p.alive && characterOf(p)?.team === 'demon');
    if (!lunatic || demons.length === 0) continue;
    const chose = done.result.kind === 'choice' ? done.result.playerIds : [];
    const names = chose.map((id) => state.players[id]?.name ?? '?');
    steps.push({
      after: ['lunatic'],
      step: {
        id: 'lunatic-told',
        kind: 'told',
        characterId: 'lunatic',
        actorIds: demons.map((p) => p.id),
        message: `${lunatic.name} is the Lunatic. Tonight they chose ${names.length > 0 ? names.join(' and ') : 'no-one'}.`,
      },
    });
  }
  // The Apprentice learns the ability they gained.
  const apprenticeStep = state.completedSteps.find(
    (s) => s.night === night && s.stepId === 'apprentice' && s.result.kind === 'choice',
  );
  const apprentice = apprenticeStep
    ? seatedPlayers(state).find((p) => p.characterId === 'apprentice' && p.gainedAbility)
    : undefined;
  if (apprentice?.gainedAbility) {
    steps.push({
      after: ['apprentice'],
      step: {
        id: 'apprentice-told',
        kind: 'told',
        characterId: 'apprentice',
        shownCharacterId: apprentice.gainedAbility,
        actorIds: [apprentice.id],
        message: "You have this character's ability.",
      },
    });
  }
  const gift = state.reminders.find(
    (r) => r.sourceCharacterId === 'barista' && samePhase(r.phase, tonight),
  );
  if (gift) {
    steps.push({
      after: ['barista'],
      step: {
        id: 'barista-told',
        kind: 'told',
        characterId: 'barista',
        actorIds: [gift.playerId],
        message:
          gift.label === 'Acts Twice'
            ? 'Until dusk, your ability works twice.'
            : 'Until dusk, you are sober and healthy, and any info you get is true.',
      },
    });
  }
  return steps;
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

/** Every Demon in play (the Pit-Hag can make more than one), alive first. */
export function demonsInPlay(state: GameState): PlayerState[] {
  const demons = seatedPlayers(state).filter((p) => characterOf(p)?.team === 'demon');
  return [...demons.filter((p) => p.alive), ...demons.filter((p) => !p.alive)];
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
    case 'told':
      return `Chosen by the ${getCharacter(step.characterId!).name}`;
  }
}
