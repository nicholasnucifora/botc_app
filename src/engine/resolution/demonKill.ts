import { changeInstructions } from '../selectors/storyteller';
import { stormCaught } from '../characters/storyteller/stormCatcher';
import { revolutionaryChange } from '../characters/storyteller/revolutionary';
import { findCharacter, getCharacter } from '../../data/characters';
import { dismissLibrarian } from '../characters/storyteller/hellsLibrarian';
import { ivoryBlocks } from '../characters/storyteller/spiritOfIvory';
import type { GameEvent } from '../model/events';
import type { GameState, PlayerState } from '../model/state';
import type { PlayerId } from '../model/types';
import { applyEvent } from '../reducer';
import { angelCases } from '../selectors/angel';
import { alivePlayers, samePhase } from '../selectors/life';
import {
  nearestTownsfolk,
  actsAs,
  characterOf,
  characterSummary,
  isThe,
  playerLabel,
} from '../selectors/players';
import { detectWin } from './wins';
import { abilityOf, abilityWorks, impairment, hasAbility } from '../selectors/status';
import { hinduNumber } from '../characters/storyteller/hindu';
import { deathAftermath, scarletWomanHeir } from './death';
import {
  followGrandchild,
  killPlayer,
  mayorTarget,
  teaChoice,
  teaSave,
  optionalType,
  monkProtected,
  soberSoldier,
  savedBy,
} from './kill';
import { allAnswered, YES_NO, type Answers, type Decision, type Line } from './decisions';

/** What the Demon's kill does: questions for the Storyteller, then lines and events. */
export interface KillResolution {
  decisions: Decision[];
  lines: Line[];
  events: GameEvent[];
}

export { monkProtected, soberSoldier };

/** The Pit-Hag made a Demon tonight, so tonight's deaths are the Storyteller's call. */
export function arbitraryDeathsTonight(state: GameState): boolean {
  if (state.phase.kind !== 'night') return false;
  const tonight = state.phase;
  return state.characterChanges.some(
    (c) =>
      c.cause === 'pithag' && samePhase(c.phase, tonight) && findCharacter(c.to)?.team === 'demon',
  );
}

/** The Fang Gu has already jumped to an Outsider this game (it only happens once). */
export function fangGuJumped(state: GameState): boolean {
  return state.characterChanges.some((c) => c.cause === 'fanggu');
}

/**
 * A Demon's night kill (TB rules §4.2, S&V §3 Demons): impaired Demon, dead target, Monk,
 * Soldier, the Mayor's bounce (★ who dies instead), the Imp's starpass (★ which Minion), the
 * Fang Gu's jump, the Vigormortis's Minions (★ which neighbour is poisoned), and the Pit-Hag
 * making a Demon (★ whether this kill happens at all).
 */
export function resolveDemonKill(
  state: GameState,
  demonId: PlayerId,
  targetId: PlayerId,
  answers: Answers,
  newId: () => string,
): KillResolution {
  const result = resolveAttack(state, demonId, targetId, answers, newId);
  // Store the attacker only on a real Sage death, including redirected attacks.
  for (const e of result.events) {
    if (
      e.type === 'PlayerDied' &&
      e.cause === 'demon' &&
      actsAs(state.players[e.playerId]!) === 'sage'
    )
      e.killerId = demonId;
  }
  return result;
}

function resolveAttack(
  state: GameState,
  demonId: PlayerId,
  targetId: PlayerId,
  answers: Answers,
  newId: () => string,
): KillResolution {
  const label = (id: PlayerId) => playerLabel(state, id);
  const demon = state.players[demonId]!;

  if (!abilityWorks(state, demon.id)) {
    return nobody(`${label(demon.id)} is the Demon, but ${impairment(state, demon.id)}.`);
  }
  // Resolve the actual attack, not the choice on the player's phone. This also covers
  // a Pukka's delayed kill and one attack out of a Shabaloth or Po turn.
  const night = state.phase.kind === 'night' ? state.phase.night : 0;
  const interventions = [
    ...angelCases(state).flatMap(({ reminder, deathIndex, victimId }) =>
      reminder?.attack && reminder.playerId === demonId
        ? [
            {
              reminder,
              id: 'angel-' + deathIndex,
              source: 'Angel',
              description: 'the reminder for ' + label(victimId),
              dismiss: { type: 'AngelConsequenceSet' as const, deathIndex, reminder: null },
            },
          ]
        : [],
    ),
    ...state.librarianCases.flatMap((entry) =>
      entry.reminder?.attack && entry.playerId === demonId
        ? [
            {
              reminder: entry.reminder,
              id: 'librarian-' + entry.reminderId,
              source: 'Hell’s Librarian',
              description: 'this reminder',
              dismiss: dismissLibrarian(entry),
            },
          ]
        : [],
    ),
  ];
  const decisions: Decision[] = [];
  for (const { reminder, id: actionId, source, description, dismiss } of interventions) {
    if (reminder.due > night || (reminder.when !== 'night' && reminder.when !== 'now')) continue;
    const targetKey = actionId + '-target';
    const minions = alivePlayers(state).filter(
      (p) => p.id !== targetId && characterOf(p)?.team === 'minion',
    );
    const options = [
      { value: 'normal', label: 'Resolve normally' },
      { value: 'stop', label: 'Stop this attack' },
      ...(minions.length ? [{ value: 'redirect', label: 'Redirect to a Minion' }] : []),
    ];
    decisions.push({
      id: actionId,
      question: `${source} · ${label(demonId)} attacks ${label(targetId)}. Changing this attack clears ${description}.`,
      options,
    });
    if (answers[actionId] === 'redirect')
      decisions.push({
        id: targetKey,
        pick: 'player',
        question: 'Which Minion takes the attack?',
        options: minions.map((p) => ({ value: p.id, label: label(p.id) })),
      });
    if (!allAnswered(decisions, answers)) return { decisions, lines: [], events: [] };
    if (answers[actionId] === 'normal') continue;
    const change: GameEvent = {
      type: 'AttackChanged',
      source: dismiss.type === 'AngelConsequenceSet' ? 'angel' : 'hellslibrarian',
      demonId,
      targetId,
      redirectId: answers[actionId] === 'redirect' ? answers[targetKey]! : null,
    };
    if (answers[actionId] === 'stop')
      return {
        decisions,
        lines: [
          {
            tone: 'ok',
            text:
              source === 'Angel'
                ? 'The Angel stops this attack.'
                : 'Hell’s Librarian stops this attack.',
          },
        ],
        events: [dismiss, change],
      };
    const next = ordinaryAttack(state, demonId, answers[targetKey]!, answers, newId);
    return {
      ...next,
      decisions: [...decisions, ...next.decisions],
      events: [dismiss, change, ...next.events],
    };
  }
  const next = ordinaryAttack(state, demonId, targetId, answers, newId);
  return decisions.length ? { ...next, decisions: [...decisions, ...next.decisions] } : next;
}

function nobody(text: string, decisions: Decision[] = []): KillResolution {
  return {
    decisions,
    lines: [{ tone: 'ok', text: `${text} This attack kills nobody.` }],
    events: [],
  };
}
function ordinaryAttack(
  state: GameState,
  demonId: PlayerId,
  targetId: PlayerId,
  answers: Answers,
  newId: () => string,
): KillResolution {
  const label = (id: PlayerId) => playerLabel(state, id);
  const demon = state.players[demonId]!;
  let target = state.players[targetId]!;
  if (!target.alive) return nobody(`${label(target.id)} is already dead.`);

  if (stormCaught(state, target))
    return {
      ...nobody(`The Storm Catcher protects ${label(target.id)} from the Demon.`),
      events: [{ type: 'StormCatcherSaved', playerId: target.id }],
    };
  const asked: Decision[] = [];
  if (arbitraryDeathsTonight(state)) {
    const decision: Decision = {
      id: 'arbitrary',
      question: 'The Pit-Hag made a Demon tonight, so deaths are your call. Does this kill happen?',
      options: YES_NO,
    };
    asked.push(decision);
    if (!allAnswered(asked, answers)) return { decisions: asked, lines: [], events: [] };
    if (answers.arbitrary === 'no') return nobody('You decided this kill doesn’t happen.', asked);
  }

  if (monkProtected(state, target.id)) {
    return nobody(
      target.id === demon.id && demon.characterId === 'imp'
        ? `${label(target.id)} chose themself, but the Monk is protecting them, so there's no starpass.`
        : `${label(target.id)} is protected by the Monk.`,
      asked,
    );
  }
  // A starpass requires a death. A Mayor can only divert a death that
  // would happen. This also covers ongoing protection on a mixed script.
  if (
    (target.id === demon.id || abilityOf(state, target) === 'mayor') &&
    savedBy(state, target.id, 'demon')
  ) {
    const result = dies(state, target, answers, newId);
    return { ...result, decisions: [...asked, ...result.decisions] };
  }
  if (target.id === demon.id) {
    const tea = teaChoice(state, target, 'demon', answers);
    asked.push(...tea.decisions);
    if (!allAnswered(asked, answers)) return { decisions: asked, events: [], lines: [] };
    if (tea.lady) return teaSave(state, target, tea.lady, asked);
    const self =
      demon.characterId === 'imp' && !hinduNumber(state)
        ? starpass(state, demon, answers, newId)
        : dies(state, demon, answers, newId);
    if (self.events.some((e) => e.type === 'CharacterChanged' && e.characterId === 'imp'))
      followGrandchild(state, demon, answers, newId, self);
    return { ...self, decisions: [...asked, ...self.decisions] };
  }
  if (soberSoldier(state, target)) {
    return nobody(`${label(target.id)} ${isThe(target, 'soldier')}.`, asked);
  }

  const bounce = mayorTarget(state, target, 'demon', answers);
  asked.push(...bounce.decisions);
  if (!allAnswered(asked, answers)) return { decisions: asked, lines: [], events: [] };
  if (!bounce.target) return nobody("The Mayor's death goes to someone who can't die.", asked);
  target = bounce.target;
  if (bounce.tea) return teaSave(state, target, bounce.tea, asked);

  const fang = demon.characterId === 'fanggu' && !fangGuJumped(state);
  const vigor = demon.characterId === 'vigormortis' && !hinduNumber(state);
  const type = fang ? 'outsider' : 'minion';
  let counts = false;
  if ((fang || vigor) && !savedBy(state, target.id, 'demon')) {
    counts = characterOf(target)?.team === type;
    // A jump replaces the original victim's death with the old Demon's.
    // Both must be able to die. Keep the original attack if that fails.
    if (fang && (!demon.alive || savedBy(state, demon.id, 'demon'))) {
      const hit = dies(state, target, answers, newId);
      if (counts || optionalType(state, target, type))
        hit.lines.unshift({
          tone: 'info',
          text: 'The old Fang Gu cannot die, so there is no jump. Resolve the attack normally.',
        });
      return { ...hit, decisions: [...asked, ...hit.decisions] };
    }
    if (optionalType(state, target, type)) {
      const id = fang ? 'fangguRegister' : 'vigormortisRegister';
      asked.push({
        id,
        question: `Does ${label(target.id)} (${characterSummary(target)}) count as ${fang ? 'an Outsider for the Fang Gu' : 'a Minion for the Vigormortis'}?`,
        options: [
          {
            value: 'yes',
            label: fang ? 'Yes, check for a jump' : 'Yes, keep the ability and check neighbours',
          },
          { value: 'no', label: 'No, resolve an ordinary attack' },
        ],
      });
      if (!allAnswered(asked, answers)) return { decisions: asked, events: [], lines: [] };
      counts = answers[id] === 'yes';
    }
  }
  if (fang && counts) {
    // The replacement requires a second possible death, this time the old Demon.
    const tea = teaChoice(state, demon, 'demon', answers);
    if (!ivoryBlocks(state, target)) {
      asked.push(...tea.decisions);
      if (!allAnswered(asked, answers)) return { decisions: asked, events: [], lines: [] };
      if (tea.lady) {
        const original = dies(state, target, answers, newId);
        const save = teaSave(state, demon, tea.lady, asked);
        return {
          decisions: [...asked, ...original.decisions],
          events: [...save.events, ...original.events],
          lines: [
            ...save.lines,
            {
              tone: 'info',
              text: 'The Fang Gu cannot die. Resolve the original attack without a jump.',
            },
            ...original.lines,
          ],
        };
      }
    }
    if (hinduNumber(state) && !ivoryBlocks(state, target)) {
      // A jump would kill the old Demon. The Hindu rule for that death takes priority.
      const result = dies(state, demon, answers, newId);
      return { ...result, decisions: [...asked, ...result.decisions] };
    }
    if (ivoryBlocks(state, target)) {
      const result = dies(state, target, answers, newId);
      return {
        ...result,
        events: [
          { type: 'TeamChangeBlocked', source: 'spiritofivory', playerIds: [target.id] },
          ...result.events,
        ],
        decisions: [...asked, ...result.decisions],
        lines: [
          {
            tone: 'info',
            text: 'Spirit of Ivory · The evil team is full. Resolve the attack normally. The Fang Gu keeps its jump.',
          },
          ...result.lines,
        ],
      };
    }
    const pair = revolutionaryChange(state, target, 'evil', answers);
    if (pair) {
      asked.push(pair.decision);
      if (!allAnswered(asked, answers)) return { decisions: asked, events: [], lines: [] };
      if (!pair.change) return { ...nobody(pair.text, asked), events: pair.events };
    }
    const result = fangGuJump(state, demon, target, answers, newId);
    followGrandchild(state, demon, answers, newId, result);
    if (pair) {
      result.events.unshift(...pair.events);
      result.lines.unshift({ tone: 'info', text: pair.text });
    }
    return { ...result, decisions: [...asked, ...result.decisions] };
  }

  const result = dies(state, target, answers, newId);
  // A Hindu return immediately ends both effects of the dead Minion.
  if (
    vigor &&
    counts &&
    result.events.some((e) => e.type === 'PlayerDied' && e.playerId === target.id)
  ) {
    const kept = vigormortisMinion(state, demon, target, answers, newId);
    return {
      decisions: [...asked, ...result.decisions, ...kept.decisions],
      lines: [...result.lines, ...kept.lines],
      events: [...result.events, ...kept.events],
    };
  }
  return { ...result, decisions: [...asked, ...result.decisions] };
}

/** The target dies, plus what follows (Scarlet Woman, Sweetheart, Ravenkeeper, Sage…). */
function dies(
  state: GameState,
  player: PlayerState,
  answers: Answers,
  newId: () => string,
): KillResolution {
  const kill = killPlayer(state, player.id, 'demon', answers, newId);
  const lines: Line[] = [...kill.lines];
  if (!kill.died || hinduNumber(state))
    return { decisions: kill.decisions, lines, events: kill.events };
  const wakesTonight: Record<string, string> = {
    ravenkeeper: 'to choose a player',
    sage: 'to learn that the Demon is 1 of 2 players',
  };
  // As the character they think they are, or whose ability they gained (an Apprentice's).
  const as = actsAs(player);
  const wakes = as && wakesTonight[as];
  if (as && wakes) {
    const name = getCharacter(as).name;
    lines.push({
      tone: 'info',
      text:
        abilityOf(state, player) === as
          ? `They ${player.gainedAbility === as ? `have the ${name}'s ability` : `are the ${name}`}, so they wake tonight ${wakes}.`
          : `They think they're the ${name}, so they still wake tonight ${wakes} (any info is your call).`,
    });
  }
  return { decisions: kill.decisions, lines, events: kill.events };
}

/**
 * Several Demon attacks in one night (the Shabaloth's 2, the Po's 3), one after another: each
 * sees the deaths before it. Questions are numbered per attack so their answers don't mix.
 */
export function resolveDemonKills(
  state: GameState,
  demonId: PlayerId,
  targetIds: readonly PlayerId[],
  answers: Answers,
  newId: () => string,
  onChoice?: (
    state: GameState,
    id: PlayerId,
    answers: Answers,
  ) => KillResolution & { blocked: boolean },
): KillResolution {
  const result: KillResolution = { decisions: [], lines: [], events: [] };
  let current = state;
  for (const [i, targetId] of targetIds.entries()) {
    // A successor does not finish the old Demon's action. Check each resolved
    // hit, including its follow-up deaths and any succession, before continuing.
    if (i > 0 && (!hasAbility(current, demonId) || detectWin(current))) break;
    const prefix = `${i + 1}:`;
    const forHit = (d: Decision): Decision => ({
      ...d,
      id: prefix + d.id,
      question: targetIds.length > 1 ? `Attack ${i + 1} · ${d.question}` : d.question,
    });
    const mine = Object.fromEntries(
      Object.entries(answers)
        .filter(([k]) => k.startsWith(prefix))
        .map(([k, v]) => [k.slice(prefix.length), v]),
    );
    const reaction = onChoice?.(current, targetId, mine);
    if (reaction) {
      result.decisions.push(...reaction.decisions.map(forHit));
      if (!allAnswered(reaction.decisions, mine)) break;
      result.events.push(...reaction.events);
      result.lines.push(...reaction.lines);
      current = reaction.events.reduce(applyEvent, current);
      if (reaction.blocked) continue;
    }
    const kill = resolveDemonKill(current, demonId, targetId, mine, newId);
    result.decisions.push(...kill.decisions.map(forHit));
    // A pending decision can consume a reminder or change who is protected on the next hit.
    if (!allAnswered(kill.decisions, mine)) break;
    result.lines.push(...kill.lines);
    result.events.push(...kill.events);
    current = kill.events.reduce(applyEvent, current);
  }
  return result;
}

/**
 * The Fang Gu attacks an Outsider for the first time: the Outsider becomes an evil Fang Gu and
 * the old Fang Gu dies instead.
 */
function fangGuJump(
  state: GameState,
  demon: PlayerState,
  target: PlayerState,
  answers: Answers,
  newId: () => string,
): KillResolution {
  const label = (id: PlayerId) => playerLabel(state, id);
  const becomes: GameEvent = {
    type: 'CharacterChanged',
    playerId: target.id,
    characterId: 'fanggu',
    cause: 'fanggu',
    alignment: 'evil',
  };
  // Worked out after the jump, so the new Fang Gu counts as the living Demon.
  const jumped = applyEvent(state, becomes);
  const aftermath = deathAftermath(jumped, demon.id, answers, newId);
  return {
    decisions: aftermath.decisions,
    lines: [
      {
        tone: 'warning',
        text: `${label(target.id)}, the ${characterSummary(target)}, counts as an Outsider: they become an evil Fang Gu instead of dying. ${label(demon.id)}, the old Fang Gu, dies.`,
      },
      {
        tone: 'info',
        text: `${changeInstructions(state, 'The new Fang Gu is woken next and told.')} This only happens once.`,
      },
      ...aftermath.lines,
    ],
    events: [
      becomes,
      { type: 'PlayerDied', playerId: demon.id, cause: 'demon' },
      ...aftermath.events,
    ],
  };
}

/** The Vigormortis killed a Minion: they keep their ability, and ★ a Townsfolk neighbour is poisoned. */
function vigormortisMinion(
  state: GameState,
  demon: PlayerState,
  minion: PlayerState,
  answers: Answers,
  newId: () => string,
): KillResolution {
  const label = (id: PlayerId) => playerLabel(state, id);
  const keeps: GameEvent = {
    type: 'ReminderAdded',
    reminderId: newId(),
    playerId: minion.id,
    label: 'Has Ability',
    sourceCharacterId: 'vigormortis',
    sourcePlayerId: demon.id,
    expires: 'never',
  };
  const lines: Line[] = [
    {
      tone: 'info',
      text:
        minion.characterId === 'mastermind'
          ? `${label(minion.id)} keeps the Mastermind ability even if the Vigormortis dies.`
          : `${label(minion.id)} counts as a Minion killed by the Vigormortis: they keep their ability while the Vigormortis lives.`,
    },
  ];
  const neighbours = nearestTownsfolk(state, minion.id);
  if (neighbours.length === 0) {
    return { decisions: [], lines, events: [keeps] };
  }
  const decision: Decision = {
    id: 'vigormortis',
    pick: 'player',
    question: `Which of ${minion.name}'s Townsfolk neighbours is poisoned?`,
    options: neighbours.map((id) => ({
      value: id,
      label: `${state.players[id]!.name} (${characterSummary(state.players[id]!)})`,
    })),
  };
  if (!allAnswered([decision], answers)) return { decisions: [decision], lines, events: [keeps] };
  const poisoned = answers.vigormortis!;
  return {
    decisions: [decision],
    lines: [
      ...lines,
      {
        tone: 'info',
        text:
          monkProtected(state, poisoned) || soberSoldier(state, state.players[poisoned]!)
            ? `${label(poisoned)} is safe from the Demon for now. The poison can take effect if protection ends.`
            : `${label(poisoned)} is poisoned while the Vigormortis lives.`,
      },
    ],
    events: [
      keeps,
      {
        type: 'ReminderAdded',
        reminderId: newId(),
        playerId: poisoned,
        linkedMinionId: minion.id,
        label: 'Poisoned',
        sourceCharacterId: 'vigormortis',
        sourcePlayerId: demon.id,
        expires: 'never',
      },
    ],
  };
}

/** The Imp killed themself: an alive Minion becomes the Imp (rules §4.4). */
function starpass(
  state: GameState,
  demon: PlayerState,
  answers: Answers,
  newId: () => string,
): KillResolution {
  const label = (id: PlayerId) => playerLabel(state, id);
  const demonCharacter = demon.characterId!;
  const demonName = getCharacter(demonCharacter).name;
  const died: GameEvent = { type: 'PlayerDied', playerId: demon.id, cause: 'demon' };
  const first: Line = { tone: 'warning', text: `${label(demon.id)} chose themself and dies.` };
  const becomes = (heir: PlayerState, cause: string): GameEvent => ({
    type: 'CharacterChanged',
    playerId: heir.id,
    characterId: demonCharacter,
    cause,
  });
  const told: Line = {
    tone: 'info',
    text: `${changeInstructions(state, `The new ${demonName} is woken next and told.`)} They don't kill tonight.`,
  };

  const heir = scarletWomanHeir(state, demon.id);
  if (heir) {
    return {
      decisions: [],
      lines: [
        first,
        {
          tone: 'warning',
          text: `${label(heir.id)}, the Scarlet Woman, must become the ${demonName}.`,
        },
        told,
      ],
      events: [died, becomes(heir, 'scarletwoman')],
    };
  }

  const minions = alivePlayers(state).filter(
    (p) => p.id !== demon.id && characterOf(p)?.team === 'minion',
  );
  if (minions.length === 0) {
    // Nobody takes over: it's an ordinary death (another Demon may still be alive).
    const result = dies(state, demon, answers, newId);
    return {
      ...result,
      lines: [
        first,
        { tone: 'warning', text: `No Minion is alive to become the ${demonName}.` },
        ...result.lines.slice(1),
      ],
    };
  }
  if (minions.length === 1) {
    const only = minions[0]!;
    return {
      decisions: [],
      lines: [
        first,
        {
          tone: 'warning',
          text: `${label(only.id)}, the ${characterSummary(only)}, is the only Minion alive, so they become the ${demonName}.`,
        },
        told,
      ],
      events: [died, becomes(only, demonCharacter)],
    };
  }

  const decision: Decision = {
    id: 'starpass',
    pick: 'player',
    question: `Which Minion becomes the ${demonName}?`,
    options: minions.map((p) => ({ value: p.id, label: `${p.name} (${characterSummary(p)})` })),
  };
  if (!allAnswered([decision], answers))
    return { decisions: [decision], lines: [first], events: [] };
  const chosen = state.players[answers.starpass!]!;
  return {
    decisions: [decision],
    lines: [
      first,
      { tone: 'warning', text: `${label(chosen.id)} becomes the ${demonName}.` },
      told,
    ],
    events: [died, becomes(chosen, demonCharacter)],
  };
}
