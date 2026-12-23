import { stormCaught } from '../characters/storyteller/stormCatcher';
import type { GameEvent } from '../model/events';
import type { GameState, PlayerState } from '../model/state';
import type { CharacterId, PlayerId } from '../model/types';
import { applyEvent } from '../reducer';
import { aliveNeighbours } from '../selectors/seating';
import {
  alignmentOf,
  appearsAlive,
  characterOf,
  characterSummary,
  firstNightWith,
  isThe,
  playerLabel,
  seatedPlayers,
  stepIdOf,
  theyAre,
} from '../selectors/players';
import { abilityOf, abilityUsed, abilityWorks, hasAbility, remindersOn } from '../selectors/status';
import { hasStorytellerCharacter } from '../selectors/storyteller';
import { twinsBlockGood } from './wins';
import { hinduNumber } from '../characters/storyteller/hindu';
import { deathAftermath, isDemon, scarletWomanHeir } from './death';
import { allAnswered, type Answers, type Decision, type Line } from './decisions';

/** How a player is being killed: protection depends on it (BMR rules §1.1). */
export type KillCause =
  | 'demon'
  | 'slayer'
  | 'gunslinger'
  | 'gnome'
  | 'gangster'
  | 'doomsayer'
  | 'hellslibrarian'
  | 'witch'
  | 'assassin'
  | 'other';

/** Any way to die: being killed, executed, or (a Traveller) exiled. */
type DeathWay = KillCause | 'execution' | 'exile';

/** Questions, lines and events for a death (or a death that doesn't happen). */
export interface KillResolution {
  decisions: Decision[];
  lines: Line[];
  events: GameEvent[];
  /** They actually died (not saved, not the Zombuul's first death). */
  died: boolean;
}

/** Why a player can't die right now, and anything that uses up (the Fool), or null. */
interface Saved {
  /** Whose ability saves them. */
  characterId: CharacterId;
  by: string;
  events: GameEvent[];
}

/** Protected by a Monk whose ability works (the Safe reminder is only placed if it does). */
export function monkProtected(state: GameState, playerId: PlayerId): boolean {
  return remindersOn(state, playerId).some(
    (r) => r.label === 'Safe' && r.sourceCharacterId === 'monk',
  );
}

/** Has the Soldier's ability (theirs, or an Apprentice's), and it works. */
export function soberSoldier(state: GameState, player: PlayerState): boolean {
  return abilityOf(state, player) === 'soldier' && abilityWorks(state, player.id);
}

/**
 * The Tea Lady protects her alive neighbours while both are good (dead players skipped, checked
 * right now). Null if no working Tea Lady protects this player.
 */
export function teaLadyFor(state: GameState, playerId: PlayerId): PlayerState | null {
  for (const lady of seatedPlayers(state)) {
    if (abilityOf(state, lady) !== 'tealady' || !lady.alive || !abilityWorks(state, lady.id)) {
      continue;
    }
    const { clockwise, counterclockwise } = aliveNeighbours(state.seating, lady.id, (id) =>
      appearsAlive(state.players[id]!),
    );
    const neighbours = [clockwise, counterclockwise].filter((id): id is string => id !== null);
    if (!neighbours.includes(playerId)) continue;
    if (neighbours.every((id) => alignmentOf(state.players[id]!) === 'good')) return lady;
  }
  return null;
}

/** The Zombuul's first death hasn't happened yet (and its ability works). */
export function zombuulWillSurvive(state: GameState, player: PlayerState): boolean {
  return (
    player.characterId === 'zombuul' &&
    !player.registersDead &&
    abilityWorks(state, player.id) &&
    !state.deaths.some((d) => d.playerId === player.id && d.seeming)
  );
}

/**
 * What stops this player dying now (not for the Assassin, who ignores it all). Exile isn't an
 * execution: only "can't die" abilities stop it (the Tea Lady, the Sailor, the Fool).
 */
function protection(
  state: GameState,
  player: PlayerState,
  cause: DeathWay,
  newId: () => string,
): Saved | null {
  if (cause === 'assassin') return null;
  if (cause !== 'execution' && stormCaught(state, player))
    return {
      characterId: 'stormcatcher',
      by: 'the Storm Catcher protects them until execution',
      events: [{ type: 'StormCatcherSaved', playerId: player.id }],
    };
  const night = state.phase.kind === 'night';
  if (cause === 'demon' && monkProtected(state, player.id)) {
    return { characterId: 'monk', by: 'the Monk protects them', events: [] };
  }
  if (cause === 'demon' && soberSoldier(state, player)) {
    return { characterId: 'soldier', by: theyAre(player, 'soldier'), events: [] };
  }
  if (
    night &&
    remindersOn(state, player.id).some(
      (r) => r.label === 'Safe' && r.sourceCharacterId === 'innkeeper',
    )
  ) {
    return { characterId: 'innkeeper', by: 'the Innkeeper protects them tonight', events: [] };
  }
  const lady = teaLadyFor(state, player.id);
  if (lady) {
    return {
      characterId: 'tealady',
      by: `the Tea Lady (${lady.name}) protects them: both her alive neighbours are good`,
      events: [],
    };
  }
  if (abilityOf(state, player) === 'sailor' && abilityWorks(state, player.id)) {
    return {
      characterId: 'sailor',
      by: `${theyAre(player, 'sailor')} (sober, so they can't die)`,
      events: [],
    };
  }
  if (
    cause === 'execution' &&
    remindersOn(state, player.id).some(
      (r) => r.label === 'Survives Execution' && r.sourceCharacterId === 'devilsadvocate',
    )
  ) {
    return { characterId: 'devilsadvocate', by: "the Devil's Advocate chose them", events: [] };
  }
  if (
    abilityOf(state, player) === 'fool' &&
    abilityWorks(state, player.id) &&
    !abilityUsed(state, player.id, 'fool')
  ) {
    return {
      characterId: 'fool',
      by: `${theyAre(player, 'fool')}: the first time they die, they don't (now used up)`,
      events: [noAbility(newId(), player.id, 'fool')],
    };
  }
  return null;
}

/** Whose ability stops this player dying right now, or null if nothing does. */
export function savedBy(state: GameState, playerId: PlayerId, cause: DeathWay): CharacterId | null {
  const player = state.players[playerId];
  if (!player?.alive) return null;
  return protection(state, player, cause, () => 'unused')?.characterId ?? null;
}

/**
 * A Traveller is exiled. Exile isn't an execution, but an ability that means they can't die
 * stops it: the Fool's, the Sailor's, the Tea Lady's (an Apprentice might have one). They're
 * still exiled, and survive.
 */
export function exilePlayer(
  state: GameState,
  playerId: PlayerId,
  newId: () => string,
): { lines: Line[]; events: GameEvent[] } {
  const player = state.players[playerId]!;
  const who = `${playerLabel(state, playerId)}, the ${characterSummary(player)},`;
  const saved = protection(state, player, 'exile', newId);
  if (saved) {
    return {
      lines: [
        {
          tone: 'ok',
          text: `${who} is exiled but doesn't die: ${saved.by}. Say they were exiled and survive (not why).`,
        },
      ],
      events: [...saved.events, { type: 'Exiled', playerId, survived: true }],
    };
  }
  return {
    lines: [{ tone: 'info', text: `${who} is exiled and dies.` }],
    events: [{ type: 'Exiled', playerId }],
  };
}

/**
 * A player would die (not by execution): protection, the Zombuul's first death, then the death
 * itself and what follows from it (Scarlet Woman, Sweetheart, Grandmother…). Pass the state
 * before the death.
 */
export function killPlayer(
  state: GameState,
  playerId: PlayerId,
  cause: KillCause,
  answers: Answers,
  newId: () => string,
): KillResolution {
  const player = state.players[playerId]!;
  const label = playerLabel(state, playerId);
  if (!player.alive) {
    return {
      decisions: [],
      lines: [{ tone: 'ok', text: `${label} is already dead.` }],
      events: [],
      died: false,
    };
  }
  const conflict: Decision[] = [];
  if (cause === 'assassin' && stormCaught(state, player)) {
    conflict.push({
      id: 'storm',
      question: `The Assassin bypasses protection. The Storm Catcher only allows execution. Which takes priority for ${label}? The Assassin spends their ability either way.`,
      options: [
        { value: 'save', label: 'Storm Catcher · Survives' },
        { value: 'kill', label: 'Assassin · Dies' },
      ],
    });
    if (!allAnswered(conflict, answers) || answers.storm === 'save')
      return {
        decisions: conflict,
        events: answers.storm === 'save' ? [{ type: 'StormCatcherSaved', playerId }] : [],
        died: false,
        lines:
          answers.storm === 'save'
            ? [
                {
                  tone: 'ok',
                  text: `The Storm Catcher saves ${label}. The Assassin has used their ability.`,
                },
              ]
            : [],
      };
  }
  const saved = protection(state, player, cause, newId);
  if (saved) {
    return {
      decisions: [],
      lines: [{ tone: 'ok', text: `${label} doesn't die: ${saved.by}.` }],
      events: saved.events,
      died: false,
    };
  }
  if (zombuulWillSurvive(state, player)) {
    return {
      decisions: [],
      lines: [
        {
          tone: 'warning',
          text: `${label} is the Zombuul: the first time they die, they live but register as dead. Announce them as dead.`,
        },
      ],
      events: [{ type: 'PlayerSeemedToDie', playerId, cause }],
      died: false,
    };
  }
  const aftermath = deathAftermath(state, playerId, answers, newId);
  const events: GameEvent[] = [{ type: 'PlayerDied', playerId, cause }, ...aftermath.events];
  const lines: Line[] = [
    { tone: 'warning', text: `${label}, the ${characterSummary(player)}, dies.` },
    ...aftermath.lines,
  ];
  const decisions = [...conflict, ...aftermath.decisions];

  // The Grandmother: if the Demon kills her grandchild, she dies too.
  const grandmother = cause === 'demon' ? grandmotherOf(state, playerId) : null;
  if (grandmother) {
    const after = events.reduce(applyEvent, state);
    const too = killPlayer(after, grandmother.id, 'other', answers, newId);
    lines.push(
      {
        tone: 'warning',
        text: `${player.name} is the Grandmother's grandchild, killed by the Demon:`,
      },
      ...too.lines,
    );
    events.push(...too.events);
    decisions.push(...too.decisions);
  }
  return { decisions, lines, events, died: true };
}

/**
 * The grandchild, as chosen at the Grandmother's first-night step (or an Apprentice's, at their
 * first night with the ability).
 */
export function grandchildOf(
  state: GameState,
): { grandmother: PlayerState; grandchild: PlayerId } | null {
  for (const grandmother of seatedPlayers(state)) {
    if (abilityOf(state, grandmother) !== 'grandmother') continue;
    const id = stepIdOf(grandmother, 'grandmother');
    const step = state.completedSteps.findLast(
      (s) =>
        s.stepId === id && s.result.kind === 'players' && s.night >= firstNightWith(grandmother),
    );
    const grandchild = step?.result.kind === 'players' ? step.result.playerIds[0] : undefined;
    if (grandchild) return { grandmother, grandchild };
  }
  return null;
}

/** A living Grandmother (ability working) whose grandchild this is. */
function grandmotherOf(state: GameState, playerId: PlayerId): PlayerState | null {
  const link = grandchildOf(state);
  if (!link || link.grandchild !== playerId) return null;
  const { grandmother } = link;
  return grandmother.alive && abilityWorks(state, grandmother.id) ? grandmother : null;
}

/**
 * A player is executed: protection (and ★ the Pacifist), the Zombuul, then the death and what
 * follows (Scarlet Woman, Minstrel, Mastermind…). A protected execution still counts as the
 * day's execution. Pass the state before it.
 */
export function executePlayer(
  state: GameState,
  playerId: PlayerId,
  answers: Answers,
  newId: () => string,
): KillResolution {
  const player = state.players[playerId]!;
  const label = playerLabel(state, playerId);
  const survives = (by: string, extra: GameEvent[] = [], decisions: Decision[] = []) => ({
    decisions,
    lines: [
      {
        tone: 'ok' as const,
        text: `${label} is executed but doesn't die: ${by}. Say they were executed and survive (not why). It still counts as today's execution.`,
      },
    ],
    events: [...extra, { type: 'Executed' as const, playerId, survived: true }],
    died: false,
  });
  const saved = protection(state, player, 'execution', newId);
  // Only spend the Fool if no other ability prevents the death.
  if (saved && saved.characterId !== 'fool') return survives(saved.by, saved.events);

  const pacifist = seatedPlayers(state).find(
    (p) => p.alive && abilityOf(state, p) === 'pacifist' && abilityWorks(state, p.id),
  );
  const decisions: Decision[] = [];
  if (
    state.phase.kind === 'day' &&
    player.alive &&
    hasStorytellerCharacter(state, 'ventriloquist')
  ) {
    decisions.push({
      id: 'ventriloquist',
      question: `Ventriloquist · Did ${label} seriously claim a different character during their nomination today, before voting ended? If so, you may let them live.${isDemon(player) ? ' Never save the Demon if doing so hands evil the win.' : ''}`,
      options: [
        { value: 'save', label: `Yes, save ${label}` },
        { value: 'pass', label: 'Continue without a save' },
      ],
    });
    if (!allAnswered(decisions, answers)) return { decisions, lines: [], events: [], died: false };
    if (answers.ventriloquist === 'save') {
      return {
        ...survives('the Ventriloquist', [], decisions),
        events: [{ type: 'Executed', playerId, survived: true, savedBy: 'ventriloquist' }],
      };
    }
  }
  if (pacifist && alignmentOf(player) === 'good') {
    decisions.push({
      id: 'pacifist',
      question: saved
        ? `Will the Pacifist protect ${label}? Otherwise the Fool will use their own protection.`
        : `${pacifist.name} ${isThe(pacifist, 'pacifist')} and ${player.name} is good: do they die?`,
      options: saved
        ? [
            { value: 'no', label: 'Save with the Pacifist' },
            { value: 'yes', label: 'Use the Fool’s protection' },
          ]
        : [
            { value: 'yes', label: `Yes: ${player.name} dies` },
            { value: 'no', label: `No: ${player.name} survives` },
          ],
    });
    if (!allAnswered(decisions, answers)) {
      return { decisions, lines: [], events: [], died: false };
    }
    if (answers.pacifist === 'no')
      return {
        ...survives('the Pacifist', [], decisions),
        events: [{ type: 'Executed', playerId, survived: true, savedBy: 'pacifist' }],
      };
  }
  if (saved) return survives(saved.by, saved.events, decisions);

  if (zombuulWillSurvive(state, player)) {
    return {
      decisions,
      lines: [
        {
          tone: 'warning',
          text: `${label} is the Zombuul: they live but register as dead. Announce them as executed and dead.`,
        },
      ],
      events: [
        { type: 'Executed', playerId, survived: true },
        { type: 'PlayerSeemedToDie', playerId, cause: 'execution' },
      ],
      died: false,
    };
  }

  const aftermath = deathAftermath(state, playerId, answers, newId);
  const events: GameEvent[] = [{ type: 'Executed', playerId }, ...aftermath.events];
  const lines: Line[] = [...aftermath.lines];

  // The Minstrel: a Minion died by execution, so everyone else is drunk until dusk tomorrow.
  const minstrel = seatedPlayers(state).find(
    (p) =>
      p.alive &&
      p.id !== playerId &&
      abilityOf(state, p) === 'minstrel' &&
      abilityWorks(state, p.id),
  );
  if (minstrel && characterOf(player)?.team === 'minion' && state.phase.kind === 'day') {
    events.push({
      type: 'ReminderAdded',
      reminderId: newId(),
      playerId: minstrel.id,
      label: 'Everyone Is Drunk',
      sourceCharacterId: 'minstrel',
      sourcePlayerId: minstrel.id,
      expires: 'never',
      untilNight: state.phase.day + 2,
    });
    lines.push({
      tone: 'warning',
      text: `A Minion died by execution and ${minstrel.name} ${isThe(minstrel, 'minstrel')}: everyone else (not Travellers) is drunk until dusk tomorrow.`,
    });
  }

  // The Mastermind: the Demon's execution would end the game, so play one more day.
  const after = events.reduce(applyEvent, state);
  const mastermind = seatedPlayers(state).find(
    (p) =>
      p.id !== playerId &&
      abilityOf(state, p) === 'mastermind' &&
      hasAbility(state, p.id) &&
      abilityWorks(state, p.id),
  );
  if (
    mastermind &&
    !hinduNumber(state) &&
    isDemon(player) &&
    !scarletWomanHeir(state, playerId) &&
    !twinsBlockGood(after) &&
    !seatedPlayers(after).some((p) => p.alive && isDemon(p))
  ) {
    events.push({ type: 'MastermindTriggered' });
    lines.push({
      tone: 'warning',
      text: `${mastermind.name} ${isThe(mastermind, 'mastermind')}: the game doesn't end. Play one more night and day. If someone is executed then, their team loses; if nobody is, good wins.`,
    });
  }

  return {
    decisions: [...decisions, ...aftermath.decisions],
    lines: [
      { tone: 'info', text: `${label}, the ${characterSummary(player)}, is executed and dies.` },
      ...lines,
    ],
    events,
    died: true,
  };
}

function noAbility(reminderId: string, playerId: PlayerId, characterId: string): GameEvent {
  return {
    type: 'ReminderAdded',
    reminderId,
    playerId,
    label: 'No Ability',
    sourceCharacterId: characterId,
    sourcePlayerId: null,
    expires: 'never',
  };
}
