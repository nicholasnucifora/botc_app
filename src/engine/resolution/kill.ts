import { possibleAlignments, registersAsTeam } from '../selectors/registration';
import { stormCaught } from '../characters/storyteller/stormCatcher';
import type { GameEvent } from '../model/events';
import type { GameState, PlayerState } from '../model/state';
import type { CharacterId, PlayerId } from '../model/types';
import { applyEvent } from '../reducer';
import { aliveNeighbours } from '../selectors/seating';
import {
  alignmentOf,
  characterOf,
  characterSummary,
  firstNightWith,
  isThe,
  playerLabel,
  seatedPlayers,
  stepIdOf,
  theyAre,
} from '../selectors/players';
import {
  abilityOf,
  abilityUsed,
  abilityWorks,
  abilityStatus,
  registersAlive,
  hasAbility,
  remindersOn,
  monkProtected,
} from '../selectors/status';
import { hasStorytellerCharacter } from '../selectors/storyteller';
import { detectWin, twinsBlockGood } from './wins';
import { hinduNumber } from '../characters/storyteller/hindu';
import { deathAftermath, demonDeath, isDemon, scarletWomanHeir } from './death';
import { allAnswered, type Answers, type Decision, type Line } from './decisions';

export { monkProtected };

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

/** Has the Soldier's ability (theirs, or an Apprentice's), and it works. */
export function soberSoldier(state: GameState, player: PlayerState): boolean {
  return (
    hasAbility(state, player.id) &&
    abilityOf(state, player) === 'soldier' &&
    abilityWorks(state, player.id)
  );
}

/** Re-evaluate both living neighbours for each death. A possible registration
 * only becomes protection when the Storyteller chooses it for this check. */
export function teaNeighbours(state: GameState, lady: PlayerState) {
  if (
    abilityOf(state, lady) !== 'tealady' ||
    !hasAbility(state, lady.id) ||
    !abilityWorks(state, lady.id)
  )
    return null;
  const { clockwise, counterclockwise } = aliveNeighbours(state.seating, lady.id, (id) =>
    registersAlive(state, state.players[id]!),
  );
  if (!clockwise || !counterclockwise) return null;
  const pair = [...new Set([clockwise, counterclockwise])].map((id) => state.players[id]!);
  const options = pair.map((p) => possibleAlignments(state, p));
  if (!options.every((a) => a.includes('good'))) return null;
  return { pair, uncertain: pair.filter((_, i) => options[i]!.includes('evil')) };
}

export function teaLadyFor(state: GameState, playerId: PlayerId): PlayerState | null {
  for (const lady of seatedPlayers(state)) {
    const check = teaNeighbours(state, lady);
    if (check && !check.uncertain.length && check.pair.some((p) => p.id === playerId)) return lady;
  }
  return null;
}

/** Ask only if the registration can change a death or save a Fool's ability.
 * A separate check is needed if a redirected attack threatens another player. */
export function teaChoice(
  state: GameState,
  target: PlayerState,
  cause: DeathWay,
  answers: Answers,
) {
  const decisions: Decision[] = [];
  if (!target.alive || cause === 'assassin') return { decisions, lady: null };
  const other = savedBy(state, target.id, cause);
  if (other && other !== 'fool') return { decisions, lady: null };
  for (const lady of seatedPlayers(state)) {
    const check = teaNeighbours(state, lady);
    if (!check?.uncertain.length || !check.pair.some((p) => p.id === target.id)) continue;
    const id = 'tea-' + target.id + '-' + lady.id;
    const names = check.pair.map((p) => playerLabel(state, p.id)).join(' and ');
    const variable = check.uncertain
      .map((p) => playerLabel(state, p.id) + ' (' + characterSummary(p) + ')')
      .join(' and ');
    decisions.push({
      id,
      question: `Tea Lady · Do ${names} both count as good for ${playerLabel(state, lady.id)}? For this check, decide how to count ${variable}.`,
      options: [
        { value: 'yes', label: `Yes, protect ${playerLabel(state, target.id)}` },
        { value: 'no', label: 'No, continue without this protection' },
      ],
    });
    if (!allAnswered(decisions, answers)) break;
    if (answers[id] === 'yes') return { decisions, lady };
  }
  return { decisions, lady: null };
}
export function teaSave(
  state: GameState,
  target: PlayerState,
  lady: PlayerState,
  decisions: Decision[],
): KillResolution {
  return {
    decisions,
    died: false,
    events: [{ type: 'TeaLadySaved', playerId: target.id, ladyId: lady.id }],
    lines: [
      {
        tone: 'ok',
        text: `${playerLabel(state, lady.id)} protects ${playerLabel(state, target.id)}. Both neighbours register as good to the Tea Lady.`,
      },
    ],
  };
}

/** The Zombuul's first death hasn't happened yet (and its ability works). */
export function zombuulWillSurvive(state: GameState, player: PlayerState): boolean {
  return (
    player.characterId === 'zombuul' &&
    registersAlive(state, player) &&
    abilityWorks(state, player.id)
  );
}

function firstZombuulDeath(
  state: GameState,
  player: PlayerState,
  cause: KillCause | 'execution',
  decisions: Decision[] = [],
): KillResolution {
  const succession = demonDeath(state, player, true);
  const playerId = player.id;
  const events: GameEvent[] = [];
  if (cause === 'execution') events.push({ type: 'Executed', playerId, survived: true });
  events.push({ type: 'PlayerSeemedToDie', playerId, cause }, ...succession.events);
  return {
    events,
    decisions,
    lines: [
      {
        tone: 'warning',
        text: player.registersDead
          ? `${playerLabel(state, playerId)} survives with their new Zombuul ability. Keep the public death marker in place.`
          : `${playerLabel(state, playerId)} is the Zombuul: they live but register as dead. Announce them as ${cause === 'execution' ? 'executed and dead' : 'dead'}.`,
      },
      ...succession.lines,
    ],
    died: false,
  };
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

/** Each ability checks a Spy or Recluse independently, before death changes
 * poison or removes the original character. */
export function optionalType(state: GameState, player: PlayerState, team: 'minion' | 'outsider') {
  return (
    registersAsTeam(player, team, state) === 'maybe' ||
    (characterOf(player)?.team === team &&
      registersAsTeam(player, team === 'minion' ? 'outsider' : 'minion', state) === 'maybe')
  );
}

function godfatherCheck(
  state: GameState,
  player: PlayerState,
  decisions: Decision[],
  answers: Answers,
) {
  if (
    state.phase.kind !== 'day' ||
    !optionalType(state, player, 'outsider') ||
    !seatedPlayers(state).some(
      (p) => p.id !== player.id && hasAbility(state, p.id) && abilityOf(state, p) === 'godfather',
    )
  )
    return {};
  decisions.push({
    id: 'godfather',
    question: `Does ${playerLabel(state, player.id)} count as an Outsider for the Godfather when they die?`,
    options: [
      { value: 'yes', label: 'Yes, count this death' },
      { value: 'no', label: 'No, ignore this death' },
    ],
  });
  return { outsiderForGodfather: answers.godfather === 'yes' };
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
  answers: Answers,
): { lines: Line[]; events: GameEvent[]; decisions: Decision[] } {
  const player = state.players[playerId]!;
  const { decisions, lady } = teaChoice(state, player, 'exile', answers);
  if (!allAnswered(decisions, answers)) return { decisions, events: [], lines: [] };
  if (lady) {
    const saved = teaSave(state, player, lady, decisions);
    return { ...saved, events: [...saved.events, { type: 'Exiled', playerId, survived: true }] };
  }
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
      decisions,
      events: [...saved.events, { type: 'Exiled', playerId, survived: true }],
    };
  }
  return {
    lines: [{ tone: 'info', text: `${who} is exiled and dies.` }],
    decisions,
    events: [{ type: 'Exiled', playerId, ...godfatherCheck(state, player, decisions, answers) }],
  };
}

/** Follow one night attack. Resolve the original ability against the final
 * target. Two Mayors can pass it back, but neither decides twice. */
export function mayorTarget(
  state: GameState,
  initial: PlayerState,
  cause: KillCause,
  answers: Answers,
) {
  const decisions: Decision[] = [];
  let target = initial;
  const asked = new Set<PlayerId>();
  while (!asked.has(target.id)) {
    const tea = teaChoice(state, target, cause, answers);
    decisions.push(...tea.decisions);
    if (!allAnswered(decisions, answers)) return { decisions, target: null };
    if (tea.lady) return { decisions, target, tea: tea.lady };
    if (
      state.phase.kind !== 'night' ||
      cause === 'assassin' ||
      !target.alive ||
      abilityOf(state, target) !== 'mayor' ||
      !abilityWorks(state, target.id) ||
      savedBy(state, target.id, cause)
    )
      break;
    asked.add(target.id);
    const id = asked.size === 1 ? 'mayor' : 'mayor' + asked.size;
    // Only group choices that need no further ruling or recorded effect.
    const others = seatedPlayers(state).filter((p) => p.id !== target.id);
    const safe = (p: PlayerState) =>
      !p.alive || (cause === 'demon' && (monkProtected(state, p.id) || soberSoldier(state, p)));
    decisions.push({
      id,
      pick: 'player',
      question:
        playerLabel(state, target.id) +
        ' ' +
        isThe(target, 'mayor') +
        '. Let them die or pass the attack to someone else?',
      options: [
        { value: target.id, label: target.name + ' dies' },
        ...others
          .filter((p) => !safe(p))
          .map((p) => ({
            value: p.id,
            label: 'Pass the attack to ' + p.name + ' (' + characterSummary(p) + ')',
          })),
        ...(others.some(safe)
          ? [
              {
                value: 'nobody',
                label:
                  cause === 'demon'
                    ? 'Nobody dies (choose a dead player or someone safe from the Demon)'
                    : 'Nobody dies (choose a dead player)',
              },
            ]
          : []),
      ],
    });
    if (!allAnswered(decisions, answers)) return { decisions, target: null };
    if (answers[id] === 'nobody') return { decisions, target: null };
    target = state.players[answers[id]!]!;
  }
  return { decisions, target };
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
  // Demon attacks decide the target upstream, before a jump or a Minion kill.
  if (cause === 'demon') return resolveDeath(state, playerId, cause, answers, newId);
  const { target, decisions, tea } = mayorTarget(state, state.players[playerId]!, cause, answers);
  if (target && tea) return teaSave(state, target, tea, decisions);
  if (!target)
    return {
      decisions,
      lines: allAnswered(decisions, answers)
        ? [{ tone: 'ok', text: 'The Mayor passes the attack to a dead player.' }]
        : [],
      events: [],
      died: false,
    };
  const result = resolveDeath(state, target.id, cause, answers, newId);
  return { ...result, decisions: [...decisions, ...result.decisions] };
}

function resolveDeath(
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
  const firstLife = zombuulWillSurvive(state, player);
  if (firstLife && cause !== 'assassin') return firstZombuulDeath(state, player, cause);
  const aftermath = deathAftermath(state, playerId, answers, newId);
  const godfather = godfatherCheck(state, player, conflict, answers);
  if (!allAnswered(conflict, answers))
    return { decisions: conflict, lines: [], events: [], died: false };
  const events: GameEvent[] = [
    { type: 'PlayerDied', playerId, cause, ...godfather },
    ...aftermath.events,
  ];
  const lines: Line[] = [
    {
      tone: 'warning',
      text: firstLife
        ? `${label}, the Zombuul, dies for real. The Assassin bypasses their first death.`
        : `${label}, the ${characterSummary(player)}, dies.`,
    },
    ...aftermath.lines,
  ];
  const decisions = [...conflict, ...aftermath.decisions];

  const result = { decisions, lines, events, died: true };
  if (cause === 'demon') followGrandchild(state, player, answers, newId, result);
  return result;
}

/** A Demon attack also includes an Imp killing themself to pass the token. */
export function followGrandchild(
  state: GameState,
  player: PlayerState,
  answers: Answers,
  newId: () => string,
  result: Pick<KillResolution, 'events' | 'decisions' | 'lines'>,
) {
  const { events, decisions, lines } = result;
  const playerId = player.id;
  for (const { grandmother, grandchild } of grandchildren(state)) {
    if (grandchild !== playerId || !grandmother.alive) continue;
    // A prior death may have changed the Tea Lady's neighbours or removed a protection.
    const after = events.reduce(applyEvent, state);
    if (!allAnswered(decisions, answers) || detectWin(after)) break;
    if (!abilityWorks(after, grandmother.id)) {
      const why = abilityStatus(after, grandmother.id).drunk ? 'drunk' : 'poisoned';
      lines.push({
        tone: 'ok',
        text: `${grandmother.name}, the Grandmother, is ${why}. The death of ${player.name} does not kill them.`,
      });
      continue;
    }
    if (!abilityWorks(state, grandmother.id)) {
      lines.push({
        tone: 'info',
        text: `After ${player.name} dies, ${grandmother.name} is sober and healthy again. The Grandmother’s ability now works.`,
      });
    }
    const too = killPlayer(after, grandmother.id, 'other', answers, newId);
    lines.push(
      {
        tone: 'warning',
        text: `The Demon killed ${player.name}, grandchild of ${grandmother.name}.`,
      },
      ...too.lines,
    );
    events.push(...too.events);
    decisions.push(...too.decisions);
  }
}

/** Each Grandmother, including a Pope copy or Apprentice, has a separate
 * starting clue. Only the most recent one for that life can trigger a death. */
export function grandchildren(state: GameState) {
  const families: Array<{ grandmother: PlayerState; grandchild: PlayerId }> = [];
  for (const grandmother of seatedPlayers(state)) {
    if (abilityOf(state, grandmother) !== 'grandmother') continue;
    const id = stepIdOf(grandmother, 'grandmother');
    const step = state.completedSteps.findLast(
      (s) =>
        s.stepId === id && s.result.kind === 'players' && s.night >= firstNightWith(grandmother),
    );
    const grandchild =
      step?.result.kind === 'players'
        ? (step.result.grandchildId ?? step.result.playerIds[0])
        : undefined;
    if (grandchild) families.push({ grandmother, grandchild });
  }
  return families;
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
  if (!player.alive)
    return {
      decisions: [],
      events: [{ type: 'Executed', playerId }],
      lines: [
        {
          tone: 'info',
          text: `${label} is already dead. This counts as an execution without another death.`,
        },
      ],
      died: false,
    };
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
  const { decisions, lady } = teaChoice(state, player, 'execution', answers);
  if (!allAnswered(decisions, answers)) return { decisions, events: [], lines: [], died: false };
  if (lady)
    return {
      ...survives(
        `the Tea Lady (${lady.name}) protects both neighbours for this check`,
        [],
        decisions,
      ),
      events: [{ type: 'Executed', playerId, survived: true, savedBy: 'tealady' }],
    };
  const saved = protection(state, player, 'execution', newId);
  // Only spend the Fool if no other ability prevents the death.
  if (saved && saved.characterId !== 'fool') return survives(saved.by, saved.events);

  const pacifist = seatedPlayers(state).find(
    (p) =>
      hasAbility(state, p.id) && abilityOf(state, p) === 'pacifist' && abilityWorks(state, p.id),
  );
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
  if (pacifist && possibleAlignments(state, player).includes('good')) {
    decisions.push({
      id: 'pacifist',
      question: saved
        ? `Will the Pacifist protect ${label}? Otherwise the Fool will use their own protection.`
        : alignmentOf(player) !== 'good'
          ? `${label} can register as good to the Pacifist. Do they die?`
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

  if (zombuulWillSurvive(state, player))
    return firstZombuulDeath(state, player, 'execution', decisions);

  const aftermath = deathAftermath(state, playerId, answers, newId);
  const lines: Line[] = [...aftermath.lines];

  // The Minstrel: a Minion died by execution, so everyone else is drunk until dusk tomorrow.
  const minstrel = seatedPlayers(state).find(
    (p) =>
      hasAbility(state, p.id) &&
      p.id !== playerId &&
      abilityOf(state, p) === 'minstrel' &&
      abilityWorks(state, p.id),
  );
  let countsAsMinion = characterOf(player)?.team === 'minion';
  if (minstrel && state.phase.kind === 'day' && optionalType(state, player, 'minion')) {
    decisions.push({
      id: 'minstrel',
      question: `Does ${label} count as a Minion for the Minstrel when they die?`,
      options: [
        { value: 'yes', label: 'Yes, trigger the Minstrel' },
        { value: 'no', label: 'No, skip the Minstrel' },
      ],
    });
    countsAsMinion = answers.minstrel === 'yes';
  }
  const godfather = godfatherCheck(state, player, decisions, answers);
  if (!allAnswered(decisions, answers)) return { decisions, lines: [], events: [], died: false };
  const events: GameEvent[] = [{ type: 'Executed', playerId, ...godfather }, ...aftermath.events];
  if (minstrel && countsAsMinion && state.phase.kind === 'day') {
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
      text: `${label} counts as a Minion for this execution and ${minstrel.name} ${isThe(minstrel, 'minstrel')}: everyone else (not Travellers) is drunk until dusk tomorrow.`,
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
      text: `${mastermind.name} ${isThe(mastermind, 'mastermind')}: the game doesn't end. Play one more night and day. If someone is executed then, their team loses. With no execution, check for a living Demon before declaring a good win.`,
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
