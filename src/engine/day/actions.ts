import { dayRegistration, mayRegister } from '../characters/storyteller/revolutionary';
import { doomsayerCallers, doomsayerTargets } from './doomsayer';
import { gangsterNeighbours } from '../characters/travellers/gangster';
import { notMe, notMeEvent } from '../characters/travellers/cacklejack';
import { gnomeKillTarget } from './gnome';
import type { GameEvent } from '../model/events';
import type { Execution, GameResult, GameState, PlayerState } from '../model/state';
import type { CharacterId, PlayerId } from '../model/types';
import { applyEvent } from '../reducer';
import { isDemon } from '../resolution/death';
import { executePlayer, exilePlayer, killPlayer } from '../resolution/kill';
import { proposeLeave } from '../resolution/leave';
import {
  allAnswered,
  YES_NO,
  type Answers,
  type Decision,
  type Line,
  type Proposal,
} from '../resolution/decisions';
import { detectWin, executionWin, klutzResult } from '../resolution/wins';
import { deathsDuring, executionOn } from '../selectors/life';
import { matronLimit } from './matron';
import {
  exileThreshold,
  canDonate,
  storytellerNominates,
  fixedNominator,
  bishopMark,
  bishopOwed,
  tracksNominations,
  butcherTurn,
  currentNomination,
  firstVote,
  gunslingerCanShoot,
  pardoned,
} from './nominations';
import {
  actsAs,
  appearsAlive,
  alignmentOf,
  characterSummary,
  isTraveller,
  playerLabel,
  seatedPlayers,
} from '../selectors/players';
import { possibleAlignments, registersAs, registersAsTeam } from '../selectors/registration';
import {
  abilityOf,
  abilityUsed,
  abilityWorks,
  hasAbility,
  impairment,
  remindersOn,
  witchCurse,
} from '../selectors/status';

/**
 * Things that happen by day that the app records (rules §3, §4.3). These are the results:
 * nominations and votes themselves are only recorded where it matters (see day/nominations.ts).
 */
export type DayAction =
  /** The public caller. The Storyteller chooses a target separately. */
  | { kind: 'doomsayer'; playerId: PlayerId }
  | { kind: 'cacklejack' | 'gnome' | 'beggar' | 'gangster'; actorId: PlayerId; playerId: PlayerId }
  | { kind: 'execute'; playerId: PlayerId }
  | { kind: 'exile'; playerId: PlayerId }
  | { kind: 'slayer'; slayerId: PlayerId; targetId: PlayerId }
  | { kind: 'virgin'; virginId: PlayerId; nominatorId: PlayerId }
  | { kind: 'gunslinger'; gunslingerId: PlayerId; targetId: PlayerId }
  /** The Witch's cursed player nominated (they die, nominations carry on). */
  | { kind: 'witch'; playerId: PlayerId }
  /** The dead Klutz publicly chose a player. */
  | { kind: 'klutz'; klutzId: PlayerId; chosenId: PlayerId }
  /** A player had to leave the game early: dead from now on. */
  | { kind: 'leave'; playerId: PlayerId }
  /** The dead Moonchild publicly chose a player (if good, they die tonight). */
  | { kind: 'moonchild'; moonchildId: PlayerId; chosenId: PlayerId }

  /** The Judge made the vote on someone's nomination pass or fail. */
  | { kind: 'judge'; judgeId: PlayerId; playerId: PlayerId; verdict?: 'fail' }
  | { kind: 'death'; playerId: PlayerId };

/** Who can do what today, so the Day screen only offers actions that make sense. */
export interface DayActors {
  /** Whoever thinks they're the Slayer and hasn't shot yet (a Drunk or poisoned shot still counts). */
  slayers: PlayerState[];
  /** Whoever thinks they're the Virgin and hasn't been nominated yet. */
  virgins: PlayerState[];
  /** The Gunslinger, if they can shoot now: straight after the day's first vote, once. */
  gunslinger: PlayerState | null;
  /** Living Travellers, who can be exiled. */
  travellers: PlayerState[];
  /** Living players the Witch cursed (with the curse still working). */
  cursed: PlayerState[];
  /**
   * Who could be executed for breaking madness (the Cerenovus, the Mutant). That can happen any
   * time, not just once nominations have started.
   */
  mad: PlayerState[];
  /** A dead Klutz (or someone who thinks they are) who hasn't chosen yet. */
  klutz: PlayerState | null;
  /** A dead Moonchild who hasn't chosen yet. */
  moonchild: PlayerState | null;
  /** The Matron, if they can swap more seats today. */
  matron: PlayerState | null;
  /** The Judge, if they haven't used their ability. */
  judge: PlayerState | null;
  /** Today's execution, if there's been one. */
  execution: Execution | undefined;
  /** The extra nomination or its vote, while a second execution is still possible. */
  butcher: ReturnType<typeof butcherTurn>;
}

function learnedOfDeathToday(state: GameState, p: PlayerState): boolean {
  if (state.phase.kind !== 'day' || p.alive) return false;
  const death = state.deaths.findLast((d) => d.playerId === p.id && !d.seeming);
  if (!death || death.cause === 'left') return false;
  if (death.phase.kind === 'day') return death.phase.day === state.phase.day;
  return (
    death.phase.kind === 'night' &&
    death.phase.night === state.phase.day &&
    !state.deadAtDusk.includes(p.id)
  );
}

function canChooseAsMoonchild(state: GameState, p: PlayerState): boolean {
  if (state.phase.kind !== 'day' || actsAs(p) !== 'moonchild' || !learnedOfDeathToday(state, p))
    return false;
  const day = state.phase.day;
  return !state.moonchildChoices.some((c) => c.moonchildId === p.id && c.day === day);
}

/** A public choice is due even if the Moonchild is currently impaired. */
export function pendingMoonchild(state: GameState) {
  const seats = seatedPlayers(state);
  if (state.result || state.phase.kind !== 'day' || !seats.some(appearsAlive)) return null;
  return seats.find((p) => canChooseAsMoonchild(state, p)) ?? null;
}

function canChooseAsKlutz(state: GameState, p: PlayerState): boolean {
  return (
    actsAs(p) === 'klutz' && learnedOfDeathToday(state, p) && !abilityUsed(state, p.id, 'klutz')
  );
}

export function dayActors(state: GameState): DayActors {
  const alive = seatedPlayers(state).filter((p) => p.alive);
  // The living, and the dead who have their ability (the Bone Collector gave it back).
  const able = seatedPlayers(state).filter((p) => hasAbility(state, p.id));
  // As the character they think they are, or whose ability they gained (an Apprentice's).
  const believes = (id: CharacterId) =>
    able.filter(
      (p) =>
        actsAs(p) === id && !(id === 'virgin' && isTraveller(p)) && !abilityUsed(state, p.id, id),
    );
  return {
    slayers: believes('slayer'),
    virgins: dayIsOver(state) ? [] : believes('virgin'),
    gunslinger:
      able.find((p) => p.characterId === 'gunslinger' && gunslingerCanShoot(state, p.id)) ?? null,
    travellers: alive.filter(isTraveller),
    cursed: alive.filter((p) => appearsAlive(p) && witchCurse(state, p.id)),
    mad: alive.filter(
      (p) =>
        remindersOn(state, p.id).some((r) => r.label === 'Mad') ||
        (abilityOf(state, p) === 'mutant' && abilityWorks(state, p.id)),
    ),
    klutz: seatedPlayers(state).find((p) => canChooseAsKlutz(state, p)) ?? null,
    moonchild: pendingMoonchild(state),
    matron: able.find((p) => matronLimit(state, p.id) > 0) ?? null,
    judge: availableJudge(state),
    execution: state.phase.kind === 'day' ? executionOn(state, state.phase.day) : undefined,
    butcher: butcherTurn(state),
  };
}

/**
 * Today's execution has happened, and there can't be another: the day is over, so there are no
 * more nominations, and night comes next. There's one execution a day (glossary; the Psychopath
 * page: "No more players may be nominated or executed today... the day ends"), plus one more
 * after a working Butcher nominates again. Other deaths by day don't end it.
 */
export function dayIsOver(state: GameState): boolean {
  if (state.phase.kind !== 'day') return false;
  return !!executionOn(state, state.phase.day) && !butcherTurn(state);
}

/** Without a recorded nomination the Storyteller identifies the current nominee at the table. */
export function availableJudge(state: GameState): PlayerState | null {
  if (state.phase.kind !== 'day' || !state.nominationsOpen || state.result || dayIsOver(state))
    return null;
  const current = currentNomination(state);
  if (current && pardoned(state, current.nomineeId, current.day, current.afterExecution))
    return null;
  return (
    seatedPlayers(state).find(
      (p) =>
        p.characterId === 'judge' &&
        p.id !== current?.nominatorId &&
        hasAbility(state, p.id) &&
        !abilityUsed(state, p.id, 'judge'),
    ) ?? null
  );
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
    case 'doomsayer': {
      const callerId = action.playerId;
      const caller = doomsayerCallers(state).find((p) => p.id === callerId);
      if (!caller)
        return blocked('Choose a living player who hasn’t called yet, with at least four alive.');
      const sides = possibleAlignments(state, caller);
      const decisions: Decision[] = [];
      if (sides.length > 1) {
        decisions.push({
          id: 'side',
          question: `How does ${label(callerId)} register for this call?`,
          options: sides.map((value) => ({
            value,
            label:
              value === alignmentOf(caller) ? `${value} (actual team)` : `Register as ${value}`,
          })),
        });
      }
      const side = sides.length === 1 ? sides[0] : sides.find((s) => s === answers.side);
      if (!side) return pending(decisions);
      const targets = doomsayerTargets(state, callerId, side);
      const optional = targets.filter((p) => p.id !== callerId && alignmentOf(p) !== side);
      decisions.push({
        id: 'target',
        question: `Choose a living ${side} player to die. You can choose the caller.${optional.map((p) => ` ${label(p.id)} can register as ${side}.`).join('')}`,
        pick: 'player',
        options: targets.map((p) => ({
          value: p.id,
          label: alignmentOf(p) === side ? label(p.id) : `${label(p.id)} registers as ${side}`,
        })),
      });
      const target = targets.find((p) => p.id === answers.target);
      if (!target) return pending(decisions);
      return killedBy(
        state,
        decisions,
        [{ type: 'DoomsayerCalled', callerId, targetId: target.id, alignment: side }],
        target,
        'doomsayer',
        [
          {
            tone: 'info',
            text: `${label(callerId)}’s call is spent for this game. Announce the outcome without revealing teams.`,
          },
        ],
        answers,
        newId,
      );
    }
    case 'beggar': {
      const { actorId, playerId } = action;
      const donor = player(playerId);
      if (player(actorId)?.characterId !== 'beggar' || !hasAbility(state, actorId))
        return blocked('The Beggar has no ability.');
      if (!canDonate(state, actorId, playerId))
        return blocked('Choose a dead player with an unused vote token.');
      const sides = possibleAlignments(state, donor);
      const decisions: Decision[] =
        sides.length > 1
          ? [
              {
                id: 'side',
                question: `How does ${label(playerId)} register?`,
                options: sides.map((value) => ({ value, label: value })),
              },
            ]
          : [];
      const alignment = sides.length === 1 ? sides[0] : sides.find((side) => side === answers.side);
      if (!alignment) return pending(decisions);
      return finish(
        state,
        decisions,
        [{ type: 'VoteTokenGiven', beggarId: actorId, playerId, alignment }],
        [
          {
            tone: 'info',
            text: `Confirm only if ${label(playerId)} offered their unused vote token. They lose it and ${label(actorId)} can vote once.`,
          },
          {
            tone: 'info',
            text: `Privately tell ${label(actorId)} that ${label(playerId)} is ${alignment}.`,
          },
        ],
      );
    }
    case 'gangster': {
      const { actorId } = action;
      const pair = gangsterNeighbours(state, actorId);
      if (!pair) return blocked('No Gangster deal available.');
      const { left, right } = pair;
      const decisions: Decision[] = [
        {
          id: 'left',
          question: `Does ${label(left.id)} agree to kill ${label(right.id)}?`,
          options: YES_NO,
        },
        {
          id: 'right',
          question: `Does ${label(right.id)} agree to kill ${label(left.id)}?`,
          options: YES_NO,
        },
      ];
      if (!allAnswered(decisions, answers)) return pending(decisions);
      if (answers.left === 'yes' && answers.right === 'yes') {
        decisions.push({
          id: 'target',
          question: `Who does ${label(actorId)} choose to kill?`,
          pick: 'player',
          options: [left, right].map((p) => ({ value: p.id, label: label(p.id) })),
        });
        if (!allAnswered(decisions, answers)) return pending(decisions);
      }
      const used: GameEvent[] = [{ ...noAbility(newId(), actorId, 'gangster'), expires: 'dusk' }];
      const victim =
        answers.left === 'yes'
          ? answers.right === 'yes'
            ? answers.target === left.id
              ? left
              : right
            : right
          : answers.right === 'yes'
            ? left
            : null;
      if (!victim || !abilityWorks(state, actorId))
        return finish(state, decisions, used, [
          {
            tone: 'info',
            text: !victim
              ? 'Neither neighbour agreed. Nobody dies.'
              : `${label(actorId)} is ${impairment(state, actorId)}. Nobody dies.`,
          },
        ]);
      return killedBy(state, decisions, used, victim, 'gangster', [], answers, newId);
    }
    case 'gnome': {
      const { actorId, playerId } = action;
      const opportunity = gnomeKillTarget(state, actorId, playerId);
      if (!opportunity)
        return blocked('The Gnome can only kill the amigo’s nominator before voting starts.');
      const outcome = killedBy(
        state,
        [],
        [],
        opportunity.nominator,
        'gnome',
        [
          {
            tone: 'info',
            text: `Confirm only if ${label(actorId)} spoke up before voting on ${label(opportunity.amigo.id)}.`,
          },
        ],
        answers,
        newId,
      );
      if (!outcome.win)
        outcome.lines.push({
          tone: 'info',
          text: `Continue the vote on ${label(opportunity.amigo.id)}.`,
        });
      return outcome;
    }
    case 'cacklejack': {
      const { actorId, playerId } = action;
      if (state.players[actorId]?.characterId !== 'cacklejack' || !hasAbility(state, actorId))
        return blocked('The Cacklejack has no ability.');
      if (
        !state.seating.includes(playerId) ||
        state.deaths.some((d) => d.playerId === playerId && d.cause === 'left')
      )
        return blocked('That player has left.');
      const previous = notMe(state, actorId);
      if (previous?.playerId === playerId) return blocked('Already marked “Not Me”.');
      const events: GameEvent[] = [];
      if (previous) events.push({ type: 'ReminderRemoved', reminderId: previous.id });
      events.push(notMeEvent(actorId, playerId, newId()));
      return {
        events,
        decisions: [],
        win: null,
        lines: [
          {
            tone: 'info',
            text: `Tonight, choose someone other than ${label(playerId)} for the Cacklejack’s change. The mark comes off at dawn.`,
          },
        ],
      };
    }
    case 'judge':
    case 'execute': {
      const target = player(action.playerId);
      if (isTraveller(target)) {
        return blocked(`${label(target.id)} is a Traveller: Travellers are exiled, not executed.`);
      }
      const done = executionOn(state, day);
      if (done && dayIsOver(state)) {
        return blocked(
          `${label(done.playerId)} was already executed today. No more executions are allowed today.`,
        );
      }
      if (pardoned(state, target.id, day, !!done)) {
        return blocked(`The Judge blocked ${label(target.id)}’s execution on this vote.`);
      }

      const current = currentNomination(state);
      const judge = availableJudge(state);
      const decisions: Decision[] = [];
      const before: GameEvent[] = [];
      const lines0: Line[] = [];
      if (action.kind === 'judge') {
        if (current?.nominatorId === action.judgeId)
          return blocked("The Judge's ability only works when someone else nominates.");
        if (judge?.id !== action.judgeId) return blocked('The Judge cannot rule on this vote.');
        if (current && current.nomineeId !== target.id)
          return blocked('The Judge can only rule on the current nomination.');
      }
      if (judge && (!current || current.nomineeId === target.id)) {
        const name = label(judge.id);
        const nominee = label(target.id);
        if (action.kind === 'execute') {
          decisions.push({
            id: 'judgeForced',
            question: `Did ${name} (Judge) force this execution?`,
            options: YES_NO,
          });
        } else if (!action.verdict) {
          decisions.push({
            id: 'verdict',
            question: `What did ${name} (Judge) decide for ${nominee}?`,
            options: [
              { value: 'pass', label: 'Force the execution' },
              { value: 'fail', label: 'Block the execution' },
            ],
          });
        }
        if (!allAnswered(decisions, answers)) return pending(decisions);
        const verdict =
          action.kind === 'judge'
            ? (action.verdict ?? answers.verdict)
            : answers.judgeForced === 'yes'
              ? 'pass'
              : undefined;
        if (verdict === 'pass' || verdict === 'fail') {
          const worked = abilityWorks(state, judge.id);
          before.push(
            { type: 'JudgeRuled', judgeId: judge.id, nomineeId: target.id, verdict, worked },
            noAbility(newId(), judge.id, 'judge'),
          );
          if (!worked)
            return finish(state, decisions, before, [
              {
                tone: 'warning',
                text: `${name} is the Judge, but ${impairment(state, judge.id)}. The ability is spent. Count the vote normally and record any execution separately.`,
              },
            ]);
          if (verdict === 'fail')
            return finish(state, decisions, before, [
              {
                tone: 'info',
                text: `${name} blocks ${nominee}’s execution. This vote counts as zero. The Judge’s ability is spent. ${done ? 'The day ends.' : 'Nominations continue.'}`,
              },
            ]);
          lines0.push({
            tone: 'info',
            text: `${name} forced the vote to pass. The Judge’s ability is spent.`,
          });
        }
      }

      const executed = substitute(state, target, decisions, answers);
      if (!allAnswered(decisions, answers)) return pending(decisions);
      const mad = madness(state, executed);
      if (mad) lines0.push(mad);
      const lines: Line[] = [...lines0];
      if (executed.alive && executed.characterId === 'saint' && !abilityWorks(state, executed.id)) {
        lines.push({
          tone: 'info',
          text: `The Saint’s ability has no effect because ${impairment(state, executed.id)}.`,
        });
      }
      return executedBy(state, decisions, before, executed, lines, answers, newId);
    }

    case 'exile': {
      const target = player(action.playerId);
      if (!isTraveller(target)) {
        return blocked(`${label(target.id)} isn't a Traveller: only Travellers can be exiled.`);
      }
      if (!target.alive) return blocked(`${label(target.id)} is already dead.`);
      if (state.exileCalls.includes(target.id))
        return blocked('Exile was already called for this Traveller today.');
      const required = exileThreshold(state);
      const support: Decision = {
        id: 'support',
        question: `Did at least ${required} players support exiling ${label(target.id)}?`,
        options: YES_NO,
      };
      if (!allAnswered([support], answers)) return pending([support]);
      if (answers.support === 'no')
        return finish(
          state,
          [support],
          [{ type: 'ExileFailed', playerId: target.id }],
          [
            {
              tone: 'info',
              text: `${label(target.id)} stays. You can call for their exile again tomorrow.`,
            },
          ],
        );
      const deviant: Decision[] =
        target.characterId === 'deviant' && abilityWorks(state, target.id)
          ? [
              {
                id: 'funny',
                question: `${label(target.id)} is the Deviant: were they funny today?`,
                options: [
                  { value: 'yes', label: "Yes: they can't die by exile" },
                  { value: 'no', label: 'No' },
                ],
              },
            ]
          : [];
      deviant.unshift(support);
      if (!allAnswered(deviant, answers)) return pending(deviant);
      if (answers.funny === 'yes' && deviant.length > 0) {
        return finish(
          state,
          deviant,
          [{ type: 'Exiled', playerId: target.id, survived: true }],
          [{ tone: 'info', text: `${who(target)} was funny today: they survive the exile.` }],
        );
      }
      const exile = exilePlayer(state, target.id, newId, answers);
      deviant.push(...exile.decisions);
      if (!allAnswered(deviant, answers)) return pending(deviant);
      return finish(state, deviant, exile.events, [
        ...exile.lines,
        {
          tone: 'info',
          text: "Exile isn't an execution: no Undertaker info, and it doesn't stop a Mayor win.",
        },
      ]);
    }

    case 'slayer': {
      const slayer = player(action.slayerId);
      const target = player(action.targetId);
      if (!hasAbility(state, slayer.id) || actsAs(slayer) !== 'slayer')
        return blocked(`${label(slayer.id)} cannot use this ability now.`);
      if (abilityUsed(state, slayer.id, 'slayer')) {
        return blocked(`${label(slayer.id)} has already used the Slayer's shot.`);
      }
      const used: GameEvent[] = [
        { type: 'SlayerShot', slayerId: slayer.id, targetId: target.id },
        noAbility(newId(), slayer.id, 'slayer'),
      ];
      const usedUp = {
        tone: 'info' as const,
        text: stillHas(state, used, slayer.id, 'slayer')
          ? 'The Barista made their ability work twice: they can shoot once more today.'
          : "The Slayer's shot is used up.",
      };

      if (impairment(state, slayer.id)) {
        return finish(state, [], used, [
          {
            tone: 'warning',
            text: `${label(slayer.id)} ${abilityOf(state, slayer) !== 'slayer' ? "thinks they're" : 'is'} the Slayer, but ${impairment(state, slayer.id)}: nothing happens.`,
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
      const check = dayRegistration(state, target, 'demon', answers);
      if (!allAnswered(check.decisions, answers)) return pending(check.decisions);
      if (check.use) {
        used.unshift(check.use);
        if (!check.counts)
          return finish(state, check.decisions, used, [
            {
              tone: 'info',
              text: `Revolutionary · ${label(target.id)} does not register as a Demon. The shot misses.`,
            },
            usedUp,
          ]);
        return killedBy(
          state,
          check.decisions,
          used,
          target,
          'slayer',
          [
            {
              tone: 'warning',
              text: `Revolutionary · ${label(target.id)} registers as a Demon for this shot.`,
            },
          ],
          answers,
          newId,
        );
      }
      if (isDemon(target)) {
        return killedBy(
          state,
          check.decisions,
          used,
          target,
          'slayer',
          [{ tone: 'warning', text: `${label(target.id)} is the Demon.` }],
          answers,
          newId,
        );
      }
      if (registersAs(target, demonIdInPlay(state), state) === 'maybe') {
        const decisions: Decision[] = [
          ...check.decisions,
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
                text: `${label(target.id)} registers as the Demon. The real Demon is still alive.`,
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
      return finish(state, check.decisions, used, [
        { tone: 'info', text: `${who(target)} isn't the Demon: nothing happens.` },
        usedUp,
      ]);
    }

    case 'virgin': {
      const virgin = player(action.virginId);
      if (isTraveller(virgin)) return blocked('Travellers cannot be nominated.');
      if (dayIsOver(state)) return blocked('Nominations have ended.');
      const fixed = fixedNominator(state, virgin.id);
      const nominator = fixed?.player ?? player(action.nominatorId);
      if (!hasAbility(state, virgin.id) || actsAs(virgin) !== 'virgin')
        return blocked(`${label(virgin.id)} cannot use this ability now.`);
      if (abilityUsed(state, virgin.id, 'virgin')) {
        return blocked(`${label(virgin.id)} has already been nominated once.`);
      }
      // The Witch kills on nomination. A sheet without nomination tracking
      // can still record that same nomination immediately after the death.
      const latest = deathsDuring(state, state.phase).at(-1);
      const cursedNomination =
        !tracksNominations(state) && latest?.cause === 'witch' && latest.playerId === nominator.id;
      if (!fixed && !appearsAlive(nominator) && !cursedNomination) {
        return blocked(
          `${label(nominator.id)} is dead, and the dead can't nominate: the nomination doesn't count, and the Virgin keeps their ability.`,
        );
      }
      const used: GameEvent[] = [
        {
          type: 'VirginNominated',
          virginId: virgin.id,
          nominatorId: nominator.id,
          ...(fixed?.byStoryteller && { byStoryteller: true as const }),
        },
        noAbility(newId(), virgin.id, 'virgin'),
      ];
      const carryOn = {
        tone: 'info' as const,
        text: stillHas(state, used, virgin.id, 'virgin')
          ? "The Barista made their ability work twice: it works the next time they're nominated today, too. Carry on with the vote as normal."
          : "The Virgin's ability is used up. Carry on with the vote as normal.",
      };
      if (fixed?.byStoryteller) {
        const owed = bishopOwed(state);
        if (!tracksNominations(state) && owed && alignmentOf(virgin) === owed)
          used.push(bishopMark(nominator.id, owed, newId()));
        return finish(state, [], used, [
          { tone: 'info', text: 'The Storyteller nominated. Nobody is executed by the Virgin.' },
          carryOn,
        ]);
      }
      if (impairment(state, virgin.id)) {
        return finish(state, [], used, [
          {
            tone: 'warning',
            text: `${label(virgin.id)} ${abilityOf(state, virgin) !== 'virgin' ? "thinks they're" : 'is'} the Virgin, but ${impairment(state, virgin.id)}: nothing happens.`,
          },
          carryOn,
        ]);
      }

      const executeNominator = (decisions: Decision[], why: string) => {
        const executed = substitute(state, nominator, decisions, answers);
        if (!allAnswered(decisions, answers)) return pending(decisions);
        return executedBy(
          state,
          decisions,
          used,
          executed,
          [
            {
              tone: 'warning',
              text: `${why}. ${label(executed.id)} is executed immediately${executed === nominator ? '' : ' instead (Scapegoat)'}.`,
            },
          ],
          answers,
          newId,
        );
      };
      const check = dayRegistration(state, nominator, 'townsfolk', answers);
      if (!allAnswered(check.decisions, answers)) return pending(check.decisions);
      if (check.use) {
        used.unshift(check.use);
        if (check.counts)
          return executeNominator(
            check.decisions,
            `Revolutionary · ${label(nominator.id)} registers as a Townsfolk`,
          );
        return finish(state, check.decisions, used, [
          {
            tone: 'info',
            text: `Revolutionary · ${label(nominator.id)} does not register as a Townsfolk.`,
          },
          carryOn,
        ]);
      }
      const townsfolk = registersAsTeam(nominator, 'townsfolk', state);
      if (townsfolk === 'yes') {
        return executeNominator(check.decisions, `${who(nominator)} is a Townsfolk`);
      }
      if (townsfolk === 'maybe') {
        const decisions: Decision[] = [
          ...check.decisions,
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
      return finish(state, check.decisions, used, [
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
      if (!gunslingerCanShoot(state, gunslinger.id)) {
        return blocked(
          `${label(gunslinger.id)} can't shoot now: the Gunslinger only gets the moment straight after the day's first vote.`,
        );
      }
      const vote = state.phase.kind === 'day' ? firstVote(state, state.phase.day) : undefined;
      if (vote && !vote.voterIds.includes(target.id)) {
        return blocked(
          `${label(target.id)} didn't vote on ${label(vote.nomineeId)}: the Gunslinger can only choose someone who did.`,
        );
      }
      // Where votes are recorded, only those who voted can be picked.
      const lines: Line[] = vote
        ? []
        : [{ tone: 'info', text: 'Check: it must be someone who voted in the first vote today.' }];
      // Once a day, whatever happens (twice, with the Barista).
      const used: GameEvent[] = [
        { ...noAbility(newId(), gunslinger.id, 'gunslinger'), expires: 'dusk' },
      ];
      if (!abilityWorks(state, gunslinger.id)) {
        return finish(state, [], used, [
          ...lines,
          {
            tone: 'warning',
            text: `${label(gunslinger.id)} is the Gunslinger, but ${impairment(state, gunslinger.id)}: nothing happens.`,
          },
        ]);
      }
      if (!target.alive) {
        return finish(state, [], used, [
          ...lines,
          { tone: 'info', text: `${label(target.id)} is already dead: nothing happens.` },
        ]);
      }
      return killedBy(
        state,
        [],
        used,
        target,
        'gunslinger',
        [...lines, { tone: 'info', text: `${label(target.id)} is shot by the Gunslinger.` }],
        answers,
        newId,
      );
    }

    case 'witch': {
      const vote = currentNomination(state);
      if (
        vote?.nominatorId === action.playerId
          ? vote.byStoryteller
          : storytellerNominates(state) && !executionOn(state, day)
      )
        return blocked('The Storyteller nominated. The Witch cannot kill the Bishop for it.');
      const target = player(action.playerId);
      if (!appearsAlive(target)) {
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
            text: `${label(target.id)} nominated while cursed by the Witch. The nomination still goes ahead.`,
          },
        ],
        answers,
        newId,
      );
    }

    case 'klutz': {
      const klutz = player(action.klutzId);
      if (!canChooseAsKlutz(state, klutz))
        return blocked('The Klutz chooses once when they learn they died.');
      const chosen = player(action.chosenId);
      if (!appearsAlive(chosen)) return blocked('The Klutz must choose an alive player.');
      const choice = (good?: boolean): GameEvent[] => [
        {
          type: 'KlutzChose',
          klutzId: klutz.id,
          chosenId: chosen.id,
          ...(good === undefined ? {} : { good }),
        },
        noAbility(newId(), klutz.id, 'klutz'),
      ];
      if (impairment(state, klutz.id)) {
        return finish(state, [], choice(), [
          {
            tone: 'warning',
            text: `${label(klutz.id)} ${klutz.characterId === 'klutz' ? 'is' : "thinks they're"} the Klutz, but ${impairment(state, klutz.id)}: nothing happens.`,
          },
        ]);
      }
      const { decisions, good, uses } = chosenAlignment(state, chosen, 'Klutz', answers);
      if (!allAnswered(decisions, answers)) return pending(decisions);
      const events = [...uses, ...choice(good)];
      const win = klutzResult(state, klutz.id, chosen.id, good);
      return finish(
        state,
        decisions,
        events,
        [
          {
            tone: win ? 'warning' : 'info',
            text: win
              ? `${who(chosen)} counted as evil for the Klutz.`
              : `${who(chosen)} counted as ${good ? 'good' : 'evil, but good can’t win while both Twins live'}: the game goes on.`,
          },
        ],
        win,
      );
    }

    case 'moonchild': {
      if (!canChooseAsMoonchild(state, player(action.moonchildId)))
        return blocked('The Moonchild chooses once when they learn they died.');
      const chosen = player(action.chosenId);
      if (!appearsAlive(chosen)) return blocked('The Moonchild must choose an alive player.');
      const { decisions, good, uses } = chosenAlignment(state, chosen, 'Moonchild', answers);
      if (!allAnswered(decisions, answers)) return pending(decisions);
      return finish(
        state,
        decisions,
        [
          ...uses,
          { type: 'MoonchildChose', moonchildId: action.moonchildId, chosenId: chosen.id, good },
        ],
        [
          {
            tone: 'info',
            text: good
              ? `${chosen.name} counted as good when chosen. They die tonight if the Moonchild is sober and healthy and nothing protects them.`
              : `${chosen.name} counted as evil when chosen. The Moonchild won’t kill them.`,
          },
        ],
      );
    }

    case 'death': {
      const target = player(action.playerId);
      if (!target.alive) return blocked(`${label(target.id)} is already dead.`);
      return killedBy(state, [], [], target, 'other', [], answers, newId);
    }

    case 'leave':
      return proposeLeave(state, action.playerId, answers, newId);
  }
}

/** The Demon on the script that's in play (for "registers as the Demon"). */
function demonIdInPlay(state: GameState): CharacterId {
  return seatedPlayers(state).find(isDemon)?.characterId ?? 'imp';
}

/** They can use it again after this (the Barista made it work twice). */
function stillHas(
  state: GameState,
  used: GameEvent[],
  playerId: PlayerId,
  characterId: CharacterId,
): boolean {
  return !abilityUsed(used.reduce(applyEvent, state), playerId, characterId);
}

function noAbility(
  reminderId: string,
  playerId: PlayerId,
  characterId: CharacterId,
): GameEvent & { type: 'ReminderAdded' } {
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
  cause: 'slayer' | 'gunslinger' | 'gnome' | 'gangster' | 'doomsayer' | 'witch' | 'other',
  lines: Line[],
  answers: Answers,
  newId: () => string,
): Proposal {
  const kill = killPlayer(state, target.id, cause, answers, newId);
  return finish(
    state,
    [...decisions, ...kill.decisions],
    [...before, ...kill.events],
    [...lines, ...kill.lines],
  );
}

// Freeze the chosen player's registration now. They might change teams before night.
function chosenAlignment(
  state: GameState,
  chosen: PlayerState,
  role: 'Klutz' | 'Moonchild',
  answers: Answers,
) {
  const sides = possibleAlignments(state, chosen);
  const decisions: Decision[] = [];
  const uses: GameEvent[] = [];
  const name = playerLabel(state, chosen.id);
  let good = sides[0] === 'good';
  if (sides.length > 1) {
    decisions.push({
      id: 'register',
      question: `Does ${name} (${characterSummary(chosen)}) count as good for the ${role}?${role === 'Klutz' ? ` Their actual team is ${alignmentOf(chosen)}. Usually use that team.` : ''}`,
      options: YES_NO,
    });
    good = answers.register === 'yes';
  } else if (mayRegister(state, chosen.id)) {
    const other = good ? 'evil' : 'good';
    decisions.push({
      id: 'revolutionary',
      question: `How does ${name} count for the ${role}?`,
      options: [
        { value: 'normal', label: `Use their real team (${sides[0]})` },
        { value: 'use', label: `Use Revolutionary once · Count as ${other}` },
      ],
    });
    if (answers.revolutionary === 'use') {
      good = !good;
      uses.push({
        type: 'RevolutionaryRegistered',
        playerId: chosen.id,
        alignment: other,
        characterId: null,
      });
    }
  }
  return { decisions, good, uses };
}

function substitute(
  state: GameState,
  target: PlayerState,
  decisions: Decision[],
  answers: Answers,
) {
  const label = (id: string) => playerLabel(state, id);
  // "If a player of your alignment is executed, you might be executed instead." The alignment
  // they register as counts: a Spy might be good, a Recluse evil.
  const scapegoat = seatedPlayers(state).find((p) => {
    if (!p.alive || p.characterId !== 'scapegoat' || p.id === target.id) return false;
    const side = alignmentOf(p);
    return abilityWorks(state, p.id) && !!side && possibleAlignments(state, target).includes(side);
  });
  const side = scapegoat ? alignmentOf(scapegoat) : null;
  if (scapegoat)
    decisions.push({
      id: 'scapegoat',
      question:
        side === alignmentOf(target)
          ? `${label(scapegoat.id)} is the Scapegoat, on the same side as ${target.name}. Are they executed instead?`
          : `${label(scapegoat.id)} is the Scapegoat (${side}). ${target.name}, the ${characterSummary(target)}, might register as ${side}. Are they executed instead?`,
      options: [
        { value: 'no', label: `No: ${target.name} is executed` },
        { value: 'yes', label: `Yes: ${scapegoat.name} is executed instead` },
      ],
    });

  return answers.scapegoat === 'yes' && scapegoat ? scapegoat : target;
}

/** An execution, plus what follows from it. */
function executedBy(
  state: GameState,
  decisions: Decision[],
  before: GameEvent[],
  target: PlayerState,
  lines: Line[],
  answers: Answers,
  newId: () => string,
): Proposal {
  const execution = executePlayer(state, target.id, answers, newId);
  return finish(
    state,
    [...decisions, ...execution.decisions],
    [...before, ...execution.events],
    [...lines, ...execution.lines],
    allAnswered(execution.decisions, answers)
      ? executionWin(state, target.id, execution.died)
      : null,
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
