import type { GameEvent } from '../model/events';
import type { Execution, GameResult, GameState, PlayerState } from '../model/state';
import type { CharacterId, PlayerId } from '../model/types';
import { applyEvent } from '../reducer';
import { deathAftermath, isDemon } from '../resolution/death';
import {
  allAnswered,
  type Answers,
  type Decision,
  type Line,
  type Proposal,
} from '../resolution/decisions';
import { detectWin, executionWin, klutzResult } from '../resolution/wins';
import { executionOn, deathsDuring } from '../selectors/life';
import {
  alignmentOf,
  characterSummary,
  isTraveller,
  playerLabel,
  seatedPlayers,
} from '../selectors/players';
import { registersAs, registersAsTeam } from '../selectors/registration';
import {
  abilityUsed,
  abilityWorks,
  impairment,
  remindersOn,
  witchCurse,
} from '../selectors/status';

/**
 * Things that happen by day that the app records (rules §3, §4.3). Nominations and votes
 * aren't tracked: only their results.
 */
export type DayAction =
  | { kind: 'execute'; playerId: PlayerId }
  | { kind: 'exile'; playerId: PlayerId }
  | { kind: 'slayer'; slayerId: PlayerId; targetId: PlayerId }
  | { kind: 'virgin'; virginId: PlayerId; nominatorId: PlayerId }
  | { kind: 'gunslinger'; gunslingerId: PlayerId; targetId: PlayerId }
  /** The Witch's cursed player nominated (they die, nominations carry on). */
  | { kind: 'witch'; playerId: PlayerId }
  /** The dead Klutz publicly chose a player. */
  | { kind: 'klutz'; klutzId: PlayerId; chosenId: PlayerId }
  | { kind: 'death'; playerId: PlayerId };

/** Who can do what today, so the Day screen only offers actions that make sense. */
export interface DayActors {
  /** Whoever thinks they're the Slayer and hasn't shot yet (a Drunk or poisoned shot still counts). */
  slayer: PlayerState | null;
  /** Whoever thinks they're the Virgin and hasn't been nominated yet. */
  virgin: PlayerState | null;
  gunslinger: PlayerState | null;
  /** Living Travellers, who can be exiled. */
  travellers: PlayerState[];
  /** Living players the Witch cursed (with the curse still working). */
  cursed: PlayerState[];
  /** A dead Klutz (or someone who thinks they are) who hasn't chosen yet. */
  klutz: PlayerState | null;
  /** Today's execution, if there's been one. */
  execution: Execution | undefined;
}

export function dayActors(state: GameState): DayActors {
  const alive = seatedPlayers(state).filter((p) => p.alive);
  const believes = (id: CharacterId) =>
    alive.find((p) => p.believedCharacterId === id && !abilityUsed(state, p.id, id)) ?? null;
  return {
    slayer: believes('slayer'),
    virgin: believes('virgin'),
    gunslinger: alive.find((p) => p.characterId === 'gunslinger') ?? null,
    travellers: alive.filter(isTraveller),
    cursed: alive.filter((p) => witchCurse(state, p.id)),
    klutz:
      seatedPlayers(state).find(
        (p) => !p.alive && p.believedCharacterId === 'klutz' && !abilityUsed(state, p.id, 'klutz'),
      ) ?? null,
    execution: state.phase.kind === 'day' ? executionOn(state, state.phase.day) : undefined,
  };
}

/**
 * What a day action would do: the lines to read, any Storyteller's-choice questions, and the
 * events to record on confirm. Nothing is recorded until the Storyteller confirms.
 */
export function proposeDayAction(
  state: GameState,
  action: DayAction,
  answers: Answers,
  newId: () => string,
): Proposal {
  if (state.phase.kind !== 'day') return blocked("It isn't day.");
  const day = state.phase.day;
  const label = (id: PlayerId) => playerLabel(state, id);
  const who = (p: PlayerState) => `${label(p.id)}, the ${characterSummary(p)},`;
  const player = (id: PlayerId) => state.players[id]!;

  switch (action.kind) {
    case 'execute': {
      const target = player(action.playerId);
      if (isTraveller(target)) {
        return blocked(`${label(target.id)} is a Traveller: Travellers are exiled, not executed.`);
      }
      const done = executionOn(state, day);
      const butcher = seatedPlayers(state).find(
        (p) => p.alive && p.characterId === 'butcher' && abilityWorks(state, p.id),
      );
      const today = state.executions.filter((e) => e.day === day).length;
      if (done && (!butcher || today >= 2)) {
        return blocked(
          `${label(done.playerId)} was already executed today. There's only one execution a day${butcher ? ' (plus one from the Butcher’s extra nomination)' : ''}.`,
        );
      }

      // "If a player of your alignment is executed, you might be executed instead."
      const scapegoat = seatedPlayers(state).find(
        (p) =>
          p.alive &&
          p.characterId === 'scapegoat' &&
          p.id !== target.id &&
          abilityWorks(state, p.id) &&
          alignmentOf(p) !== null &&
          alignmentOf(p) === alignmentOf(target),
      );
      const lines0: Line[] = [];
      const decisions: Decision[] = scapegoat
        ? [
            {
              id: 'scapegoat',
              question: `${label(scapegoat.id)} is the Scapegoat, on the same side as ${target.name}. Are they executed instead?`,
              options: [
                { value: 'no', label: `No: ${target.name} is executed` },
                { value: 'yes', label: `Yes: ${scapegoat.name} is executed instead` },
              ],
            },
          ]
        : [];
      if (!allAnswered(decisions, answers)) return pending(decisions);

      const executed = answers.scapegoat === 'yes' && scapegoat ? scapegoat : target;
      const mad = madness(state, executed);
      if (mad) lines0.push(mad);
      if (!executed.alive) {
        return finish(
          state,
          decisions,
          [{ type: 'Executed', playerId: executed.id }],
          [
            ...lines0,
            {
              tone: 'info',
              text: `${label(executed.id)} is already dead: this still counts as today's execution (so no Mayor or Vortox win today), but nobody dies.`,
            },
          ],
        );
      }
      const lines: Line[] = [
        ...lines0,
        { tone: 'info', text: `${who(executed)} is executed and dies.` },
      ];
      if (executed.characterId === 'saint' && !abilityWorks(state, executed.id)) {
        lines.push({
          tone: 'info',
          text: `They're the Saint, but ${impairment(state, executed.id)}: evil doesn't win.`,
        });
      }
      return executedBy(state, decisions, [], executed, lines, answers, newId);
    }

    case 'exile': {
      const target = player(action.playerId);
      if (!isTraveller(target)) {
        return blocked(`${label(target.id)} isn't a Traveller: only Travellers can be exiled.`);
      }
      if (!target.alive) return blocked(`${label(target.id)} is already dead.`);
      const deviant: Decision[] =
        target.characterId === 'deviant' && abilityWorks(state, target.id)
          ? [
              {
                id: 'funny',
                question: `${label(target.id)} is the Deviant: were they funny today?`,
                options: [
                  { value: 'yes', label: "Yes: they can't die by exile" },
                  { value: 'no', label: 'No: they die' },
                ],
              },
            ]
          : [];
      if (!allAnswered(deviant, answers)) return pending(deviant);
      if (answers.funny === 'yes' && deviant.length > 0) {
        return finish(
          state,
          deviant,
          [],
          [{ tone: 'info', text: `${who(target)} was funny today: they survive the exile.` }],
        );
      }
      return finish(
        state,
        deviant,
        [{ type: 'Exiled', playerId: target.id }],
        [
          { tone: 'info', text: `${who(target)} is exiled and dies.` },
          {
            tone: 'info',
            text: "Exile isn't an execution: no Undertaker info, and it doesn't stop a Mayor win.",
          },
        ],
      );
    }

    case 'slayer': {
      const slayer = player(action.slayerId);
      const target = player(action.targetId);
      if (abilityUsed(state, slayer.id, 'slayer')) {
        return blocked(`${label(slayer.id)} has already used the Slayer's shot.`);
      }
      const used: GameEvent[] = [
        { type: 'SlayerShot', slayerId: slayer.id, targetId: target.id },
        noAbility(newId(), slayer.id, 'slayer'),
      ];
      const usedUp = { tone: 'info' as const, text: "The Slayer's shot is used up." };

      if (!abilityWorks(state, slayer.id)) {
        return finish(state, [], used, [
          {
            tone: 'warning',
            text: `${label(slayer.id)} ${slayer.characterId === 'drunk' ? "thinks they're" : 'is'} the Slayer, but ${impairment(state, slayer.id)}: nothing happens.`,
          },
          usedUp,
        ]);
      }
      if (!target.alive) {
        return finish(state, [], used, [
          { tone: 'info', text: `${label(target.id)} is already dead: nothing happens.` },
          usedUp,
        ]);
      }
      if (isDemon(target)) {
        return killedBy(
          state,
          [],
          used,
          target,
          'slayer',
          [{ tone: 'warning', text: `${who(target)} is the Demon: they die.` }],
          answers,
          newId,
        );
      }
      if (registersAs(target, demonIdInPlay(state), state) === 'maybe') {
        const decisions: Decision[] = [
          {
            id: 'register',
            question: `Does ${label(target.id)}, the ${characterSummary(target)}, register as the Demon?`,
            options: [
              { value: 'yes', label: `Yes: ${target.name} dies` },
              { value: 'no', label: 'No: nothing happens' },
            ],
          },
        ];
        if (!allAnswered(decisions, answers)) return pending(decisions);
        if (answers.register === 'yes') {
          return killedBy(
            state,
            decisions,
            used,
            target,
            'slayer',
            [
              {
                tone: 'warning',
                text: `${who(target)} registers as the Demon and dies. The real Demon is still alive.`,
              },
            ],
            answers,
            newId,
          );
        }
        return finish(state, decisions, used, [
          {
            tone: 'info',
            text: `${label(target.id)} doesn't register as the Demon: nothing happens.`,
          },
          usedUp,
        ]);
      }
      return finish(state, [], used, [
        { tone: 'info', text: `${who(target)} isn't the Demon: nothing happens.` },
        usedUp,
      ]);
    }

    case 'virgin': {
      const virgin = player(action.virginId);
      const nominator = player(action.nominatorId);
      if (abilityUsed(state, virgin.id, 'virgin')) {
        return blocked(`${label(virgin.id)} has already been nominated once.`);
      }
      if (!nominator.alive) {
        return blocked(
          `${label(nominator.id)} is dead, and the dead can't nominate: the nomination doesn't count, and the Virgin keeps their ability.`,
        );
      }
      const used: GameEvent[] = [
        { type: 'VirginNominated', virginId: virgin.id, nominatorId: nominator.id },
        noAbility(newId(), virgin.id, 'virgin'),
      ];
      const carryOn = {
        tone: 'info' as const,
        text: "The Virgin's ability is used up. Carry on with the vote as normal.",
      };
      if (!abilityWorks(state, virgin.id)) {
        return finish(state, [], used, [
          {
            tone: 'warning',
            text: `${label(virgin.id)} ${virgin.characterId === 'drunk' ? "thinks they're" : 'is'} the Virgin, but ${impairment(state, virgin.id)}: nothing happens.`,
          },
          carryOn,
        ]);
      }

      const executeNominator = (decisions: Decision[], why: string) =>
        executedBy(
          state,
          decisions,
          used,
          nominator,
          [
            {
              tone: 'warning',
              text: `${why}: they're executed immediately and the day ends. Nobody else can be executed today.`,
            },
          ],
          answers,
          newId,
        );
      const townsfolk = registersAsTeam(nominator, 'townsfolk', state);
      if (townsfolk === 'yes') {
        return executeNominator([], `${who(nominator)} is a Townsfolk`);
      }
      if (townsfolk === 'maybe') {
        const decisions: Decision[] = [
          {
            id: 'register',
            question: `Does ${label(nominator.id)}, the ${characterSummary(nominator)}, register as a Townsfolk?`,
            options: [
              { value: 'yes', label: `Yes: ${nominator.name} is executed` },
              { value: 'no', label: 'No: nothing happens' },
            ],
          },
        ];
        if (!allAnswered(decisions, answers)) return pending(decisions);
        if (answers.register === 'yes') {
          return executeNominator(decisions, `${who(nominator)} registers as a Townsfolk`);
        }
        return finish(state, decisions, used, [
          {
            tone: 'info',
            text: `${label(nominator.id)} doesn't register as a Townsfolk: nothing happens.`,
          },
          carryOn,
        ]);
      }
      return finish(state, [], used, [
        {
          tone: 'info',
          text:
            nominator.characterId === 'drunk'
              ? `${who(nominator)} isn't a Townsfolk (the Drunk is an Outsider): nothing happens.`
              : `${who(nominator)} isn't a Townsfolk: nothing happens.`,
        },
        carryOn,
      ]);
    }

    case 'gunslinger': {
      const gunslinger = player(action.gunslingerId);
      const target = player(action.targetId);
      const lines: Line[] = [
        { tone: 'info', text: 'Check: it must be someone who voted in the first vote today.' },
      ];
      if (deathsDuring(state, state.phase).some((d) => d.cause === 'gunslinger')) {
        lines.push({ tone: 'warning', text: 'The Gunslinger has already shot someone today.' });
      }
      if (!abilityWorks(state, gunslinger.id)) {
        return finish(
          state,
          [],
          [],
          [
            ...lines,
            {
              tone: 'warning',
              text: `${label(gunslinger.id)} is the Gunslinger, but ${impairment(state, gunslinger.id)}: nothing happens.`,
            },
          ],
        );
      }
      if (!target.alive) {
        return finish(
          state,
          [],
          [],
          [
            ...lines,
            { tone: 'info', text: `${label(target.id)} is already dead: nothing happens.` },
          ],
        );
      }
      return killedBy(
        state,
        [],
        [],
        target,
        'gunslinger',
        [...lines, { tone: 'info', text: `${who(target)} is shot by the Gunslinger and dies.` }],
        answers,
        newId,
      );
    }

    case 'witch': {
      const target = player(action.playerId);
      if (!target.alive) {
        return blocked(`${label(target.id)} is dead: the dead can't nominate.`);
      }
      const curse = remindersOn(state, target.id).find(
        (r) => r.label === 'Cursed' && r.sourceCharacterId === 'witch',
      );
      if (!curse) return blocked(`${label(target.id)} isn't cursed by a working Witch.`);
      if (!witchCurse(state, target.id)) {
        return finish(
          state,
          [],
          [],
          [
            {
              tone: 'info',
              text: 'Only 3 players are alive, so the Witch has lost her ability: nothing happens.',
            },
          ],
        );
      }
      return killedBy(
        state,
        [],
        [],
        target,
        'witch',
        [
          {
            tone: 'warning',
            text: `${who(target)} nominated while cursed by the Witch: they die straight away. The nomination still goes ahead.`,
          },
        ],
        answers,
        newId,
      );
    }

    case 'klutz': {
      const klutz = player(action.klutzId);
      const chosen = player(action.chosenId);
      if (!chosen.alive) return blocked('The Klutz must choose an alive player.');
      const events: GameEvent[] = [
        { type: 'KlutzChose', klutzId: klutz.id, chosenId: chosen.id },
        noAbility(newId(), klutz.id, 'klutz'),
      ];
      if (!abilityWorks(state, klutz.id)) {
        return finish(state, [], events, [
          {
            tone: 'warning',
            text: `${label(klutz.id)} ${klutz.characterId === 'klutz' ? 'is' : "thinks they're"} the Klutz, but ${impairment(state, klutz.id)}: nothing happens.`,
          },
        ]);
      }
      const win = klutzResult(state, klutz.id, chosen.id);
      return finish(
        state,
        [],
        events,
        [
          {
            tone: win ? 'warning' : 'info',
            text: win
              ? `${who(chosen)} is evil.`
              : `${who(chosen)} is ${alignmentOf(chosen) === 'evil' ? 'evil, but good can’t win while both Twins live' : 'good'}: the game goes on.`,
          },
        ],
        win,
      );
    }

    case 'death': {
      const target = player(action.playerId);
      if (!target.alive) return blocked(`${label(target.id)} is already dead.`);
      return killedBy(
        state,
        [],
        [],
        target,
        'other',
        [{ tone: 'info', text: `${who(target)} dies.` }],
        answers,
        newId,
      );
    }
  }
}

/** The Demon on the script that's in play (for "registers as the Demon"). */
function demonIdInPlay(state: GameState): CharacterId {
  return seatedPlayers(state).find(isDemon)?.characterId ?? 'imp';
}

function noAbility(reminderId: string, playerId: PlayerId, characterId: CharacterId): GameEvent {
  // No source player: it marks the ability as used up even if they're the Drunk.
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

/** A death (not an execution), plus what follows from it (★ the Sweetheart's drunk). */
function killedBy(
  state: GameState,
  decisions: Decision[],
  before: GameEvent[],
  target: PlayerState,
  cause: 'slayer' | 'gunslinger' | 'witch' | 'other',
  lines: Line[],
  answers: Answers,
  newId: () => string,
): Proposal {
  const aftermath = deathAftermath(state, target.id, answers, newId);
  return finish(
    state,
    [...decisions, ...aftermath.decisions],
    [...before, { type: 'PlayerDied', playerId: target.id, cause }, ...aftermath.events],
    [...lines, ...aftermath.lines],
  );
}

/** An execution of a living player, plus what follows from it. */
function executedBy(
  state: GameState,
  decisions: Decision[],
  before: GameEvent[],
  target: PlayerState,
  lines: Line[],
  answers: Answers,
  newId: () => string,
): Proposal {
  const aftermath = deathAftermath(state, target.id, answers, newId);
  return finish(
    state,
    [...decisions, ...aftermath.decisions],
    [...before, { type: 'Executed', playerId: target.id }, ...aftermath.events],
    [...lines, ...aftermath.lines],
    executionWin(state, target.id),
  );
}

/** A note when the executed player was mad (Cerenovus, Mutant): a madness execution. */
function madness(state: GameState, player: PlayerState): Line | null {
  const mad = remindersOn(state, player.id).find((r) => r.label === 'Mad');
  if (mad) {
    return {
      tone: 'info',
      text: `${player.name} was told to be mad (the Cerenovus). If they weren't, this can be a madness execution: it still counts as today's execution.`,
    };
  }
  return null;
}

/** Works out whether the game would end once these events are recorded. */
function finish(
  state: GameState,
  decisions: Decision[],
  events: GameEvent[],
  lines: Line[],
  win: GameResult | null = null,
): Proposal {
  const next = events.reduce(applyEvent, state);
  return { decisions, events, lines, win: win ?? detectWin(next) };
}

function pending(decisions: Decision[]): Proposal {
  return { decisions, events: [], lines: [], win: null };
}

function blocked(reason: string): Proposal {
  return { decisions: [], events: [], lines: [], win: null, blocked: reason };
}
