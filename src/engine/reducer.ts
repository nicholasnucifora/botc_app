import { updateGoals } from './characters/storyteller/zenomancer';
import { popePlayers } from './setup/pope';
import { canSwitchKnaves, knavesIssue, sameHost } from './characters/storyteller/knaves';
import { hinduNumber, pendingHindu, validHinduPick } from './characters/storyteller/hindu';
import { stormChoices, stormRecipients } from './characters/storyteller/stormCatcher';
import { gameScript, validSupplement } from './setup/bootlegger';
import { findCharacter } from '../data/characters';
import { canPair, presentPair, validRegistration } from './characters/storyteller/revolutionary';
import {
  canCallFiddler,
  canPickFiddler,
  fiddlerPair,
  fiddlerPlayers,
  fiddlerResult,
} from './characters/storyteller/fiddler';
import { doomsayerTargets } from './day/doomsayer';
import {
  storytellerNominates,
  canVote,
  deadVoteChange,
  ferrymanOffer,
  voteWeight,
  votingRound,
} from './day/nominations';
import { votesToPutOnBlock } from './day/votes';
import type { GameEvent } from './model/events';
import {
  infoKey,
  type DeathCause,
  type GameState,
  type Nomination,
  type PlayerState,
  type TravellerPlan,
} from './model/state';
import { startingAlignment, type CharacterId, type PlayerId } from './model/types';
import { canJuggleToday } from './selectors/juggler';
import { canProtect } from './selectors/angel';
import { canRecordSilence, consequenceDueRound } from './selectors/consequences';
import { livingCounts, executionOn } from './selectors/life';
import {
  actsAs,
  alignmentOf,
  appearsAlive,
  characterOf,
  isStepOf,
  isTraveller,
  stepIdOf,
  stepActor,
} from './selectors/players';
import { startsWithVisit } from './characters/registry';
import { masterNightOrder } from './night/nightOrder';
import { nightAction } from './selectors/nightAction';
import { interferenceAtStep } from './selectors/interference';
import {
  abilityOf,
  abilityStatus,
  abilityWorks,
  remindersOn,
  hasAbility,
  reminderActive,
  registersAlive,
} from './selectors/status';
import { pendingTorReveal } from './characters/storyteller/tor';
import { hiddenIdentities, fibbinUse } from './selectors/storyteller';

/** Thrown when the event log can't be replayed: a bug or a corrupted save, never user error. */
export class InvalidEventError extends Error {
  constructor(event: GameEvent, reason: string) {
    super(`Can't apply ${event.type}: ${reason}`);
    this.name = 'InvalidEventError';
  }
}

/** Rebuilds the game state from its full event log. */
export function replay(events: readonly GameEvent[]): GameState {
  let state: GameState | null = null;
  for (const event of events) state = applyEvent(state, event);
  if (!state) throw new Error('Cannot replay an empty event log');
  return state;
}

/** Applies one event. Pure: returns a new state and never mutates the old one. */
export function applyEvent(state: GameState | null, event: GameEvent): GameState {
  let next = followRedHerring(applyOne(state, event));
  // Only the abilities which actually extended the game can keep it going.
  // A later replacement or a cure cannot start that extra day a second time.
  if (next.mastermind) {
    const { day, holders } = next.mastermind;
    const active = holders.filter(
      (id) =>
        workingMastermind(next, id) &&
        !(event.type === 'CharacterChanged' && event.playerId === id),
    );
    if (
      (event.type === 'NightStarted' && event.night > day + 1) ||
      (holders.length && !active.length)
    )
      next = { ...next, mastermind: null };
    else if (active.length !== holders.length)
      next = { ...next, mastermind: { day, holders: active } };
  }
  if (
    state?.phase.kind === 'night' &&
    !state.beforeStepPlayers &&
    (event.type === 'CharacterChanged' || event.type === 'AlignmentChanged')
  ) {
    return { ...next, beforeStepPlayers: state.players };
  }
  return next;
}

/**
 * Until the game starts, a red herring chosen as a character is whoever has it, so it goes
 * with that character when characters are dealt, handed out or moved, or a person is replaced.
 */
function followRedHerring(state: GameState): GameState {
  if (state.phase.kind !== 'setup' || state.redHerringRole === null) return state;
  const holder = state.seating.find(
    (id) => state.players[id]?.characterId === state.redHerringRole,
  );
  return (holder ?? null) === state.redHerringId
    ? state
    : { ...state, redHerringId: holder ?? null };
}

/** The same characters, whatever Travellers come or go: they're never part of a prepared bag. */
function sameButTravellers(a: readonly CharacterId[], b: readonly CharacterId[]): boolean {
  const others = (ids: readonly CharacterId[]) =>
    ids.filter((id) => findCharacter(id)?.team !== 'traveller').sort();
  return others(a).join() === others(b).join();
}

type TravellerPlans = GameState['travellerPlans'];

/** The plans that pass, the rest forgotten. */
const plansWhere = (
  plans: TravellerPlans,
  keep: (characterId: CharacterId, plan: TravellerPlan) => boolean,
): TravellerPlans =>
  Object.fromEntries(Object.entries(plans).filter(([id, plan]) => keep(id, plan)));

function applyOne(state: GameState | null, event: GameEvent): GameState {
  if (event.type === 'GameCreated') {
    if (state) throw new InvalidEventError(event, 'game already exists');
    return {
      id: event.gameId,
      scriptId: event.scriptId,
      ...(event.customScript && { customScript: event.customScript }),
      phase: { kind: 'setup' },
      seats: [],
      seating: [],
      storytellerSlot: null,
      players: {},
      bag: null,
      preparedBagId: null,
      preparedBagBy: null,
      storyteller: null,
      knaves: null,
      handedOut: false,
      rerollsAllowed: {},
      drawSide: {},
      travellerPlans: {},
      redHerringId: null,
      redHerringRole: null,
      bluffs: [],
      storytellerCharacters: [],
      stormCatcher: null,
      stormRecipients: [],
      bootlegger: null,
      revolutionaries: null,
      revolutionaryDraw: null,
      revolutionaryWakeTogether: null,
      revolutionaryUse: null,
      fiddler: null,
      angelProtected: [],
      librarianCases: [],
      zenomancerGoals: [],
      fiascoReminder: 'pending',
      startingInfo: {},
      reminders: [],
      completedSteps: [],
      goonWakes: [],
      deaths: [],
      hinduSuccession: false,
      deadAtDusk: [],
      executions: [],
      characterChanges: [],
      result: null,
      mvpId: undefined,
      twinPairs: [],
      nominationsOpen: false,
      dayFlags: {},
      duchess: null,
      doomsayerCalls: [],
      exileCalls: [],
      nominations: [],
      manualDeadVotes: [],
      ferryman: null,
      donatedTokens: [],
      pardons: [],
      jugglerGuesses: [],
      savantVisits: [],
      savantUseCount: 0,
      moonchildChoices: [],
      mastermind: null,
      resurrections: [],
      matronTurns: [],
    };
  }
  if (!state) throw new InvalidEventError(event, 'no GameCreated event first');

  if (
    state.fiddler &&
    !state.result &&
    event.type !== 'FiddlerPicked' &&
    event.type !== 'FiddlerRevealed' &&
    event.type !== 'FiddlerCounted' &&
    event.type !== 'GameEnded'
  )
    throw new InvalidEventError(event, 'normal play has stopped for the Fiddler');

  switch (event.type) {
    case 'RevolutionariesPaired':
      if (!canPair(state, ...event.playerIds))
        throw new InvalidEventError(event, 'choose two adjacent Revolutionaries');
      return {
        ...state,
        revolutionaries: [...event.playerIds],
        revolutionaryDraw: null,
        revolutionaryWakeTogether: null,
      };
    case 'RevolutionaryDrawSet':
      if (
        state.phase.kind !== 'setup' ||
        state.handedOut ||
        !state.revolutionaries ||
        !canPair(state, ...state.revolutionaries)
      )
        throw new InvalidEventError(event, 'choose a Revolutionary pair before dealing');
      return { ...state, revolutionaryDraw: event.draw };
    case 'RevolutionaryWakeSet':
      if (!presentPair(state))
        throw new InvalidEventError(event, 'both Revolutionaries must be present');
      return { ...state, revolutionaryWakeTogether: event.together };
    case 'RevolutionaryRegistered':
      if (!validRegistration(state, event))
        throw new InvalidEventError(event, 'invalid or spent Revolutionary registration');
      return { ...state, revolutionaryUse: event };
    case 'FiddlerStarted':
      if (!canCallFiddler(state, event.demonId))
        throw new InvalidEventError(event, 'cannot start a Fiddler contest');
      return { ...state, fiddler: { demonId: event.demonId, playerId: null, hands: null } };
    case 'FiddlerPicked':
      if (!state.fiddler || !canPickFiddler(state, event.playerId))
        throw new InvalidEventError(event, 'choose another player at the table');
      return { ...state, fiddler: { ...state.fiddler, playerId: event.playerId } };
    case 'FiddlerRevealed':
      if (!state.fiddler || state.fiddler.hands || !fiddlerPair(state))
        throw new InvalidEventError(event, 'contestants must be on opposite teams');
      return { ...state, fiddler: { ...state.fiddler, hands: [null, null] } };
    case 'FiddlerCounted': {
      if (
        state.result ||
        !state.fiddler?.hands ||
        !Number.isInteger(event.hands) ||
        event.hands < 0 ||
        event.hands > fiddlerPlayers(state).length
      )
        throw new InvalidEventError(event, 'invalid Fiddler tally');
      const hands: [number | null, number | null] = [...state.fiddler.hands];
      hands[event.index] = event.hands;
      return { ...state, fiddler: { ...state.fiddler, hands } };
    }
    case 'PlayerSeated': {
      if (state.players[event.playerId]) throw new InvalidEventError(event, 'player exists');
      const player = newPlayer(event.playerId, event.name, event.rosterId ?? null);
      return withSeats(
        { ...state, players: { ...state.players, [event.playerId]: player } },
        insertAt(state.seats, event.seatIndex, event.playerId),
      );
    }
    case 'PlayerSat': {
      if (state.players[event.playerId]) throw new InvalidEventError(event, 'player exists');
      if (state.seats[event.seatIndex] !== null) {
        throw new InvalidEventError(event, `seat ${event.seatIndex + 1} isn't empty`);
      }
      const seats = [...state.seats];
      seats[event.seatIndex] = event.playerId;
      const player = newPlayer(event.playerId, event.name, event.rosterId);
      return withSeats(
        { ...state, players: { ...state.players, [event.playerId]: player } },
        seats,
      );
    }
    case 'SeatsArranged': {
      const placed = event.seats.filter((id): id is string => id !== null);
      const current = Object.keys(state.players);
      if (
        placed.length !== current.length ||
        new Set(placed).size !== placed.length ||
        placed.some((id) => !state.players[id])
      ) {
        throw new InvalidEventError(event, 'must place every current player exactly once');
      }
      return withSeats(state, [...event.seats]);
    }
    case 'PlayerUnseated': {
      requirePlayer(state, event, event.playerId);
      return withoutPlayer(
        state,
        event.playerId,
        state.seats.map((id) => (id === event.playerId ? null : id)),
      );
    }
    case 'StorytellerPositioned':
      return { ...state, storytellerSlot: event.slot };
    case 'CharactersSwapped': {
      const [a, b] = event.playerIds.map((id) => requirePlayer(state, event, id));
      const roleOf = (p: PlayerState) => ({
        characterId: p.characterId,
        believedCharacterId: p.believedCharacterId,
        travellerAlignment: p.travellerAlignment,
        alignmentOverride: p.alignmentOverride,
        gainedAbility: p.gainedAbility,
        gainedBy: p.gainedBy,
        gainedNight: p.gainedNight,
        gainedDemon: p.gainedDemon,
        registersDead: p.registersDead,
        freshZombuul: p.freshZombuul,
      });
      // A Traveller meant for one of them is the other's now: it was moved by hand.
      const travellerPlans = { ...state.travellerPlans };
      for (const [from, to] of [
        [a!, b!],
        [b!, a!],
      ] as const) {
        const plan = from.characterId ? travellerPlans[from.characterId] : undefined;
        if (plan?.playerId) travellerPlans[from.characterId!] = { ...plan, playerId: to.id };
      }
      return {
        ...state,
        twinPairs: state.twinPairs.map((p) => ({
          ...p,
          ownerId: p.ownerId === a!.id ? b!.id : p.ownerId === b!.id ? a!.id : p.ownerId,
        })),
        players: {
          ...state.players,
          [a!.id]: { ...a!, ...roleOf(b!) },
          [b!.id]: { ...b!, ...roleOf(a!) },
        },
        travellerPlans,
      };
    }
    case 'PlayerRenamed':
      return updatePlayer(state, event, (p) => ({ ...p, name: event.name }));
    case 'PlayerMoved': {
      requirePlayer(state, event, event.playerId);
      const without = state.seats.filter((id) => id !== event.playerId);
      return withSeats(state, insertAt(without, event.seatIndex, event.playerId));
    }
    case 'PlayerRemoved': {
      requirePlayer(state, event, event.playerId);
      return withoutPlayer(
        state,
        event.playerId,
        state.seats.filter((id) => id !== event.playerId),
      );
    }
    case 'CharacterAssigned': {
      const assigned = updatePlayer(state, event, (p) => ({
        ...p,
        characterId: event.characterId,
        // The Drunk's believed character is chosen separately (DrunkCharacterChosen). The
        // Lunatic thinks they're the Demon in play, like swapping their token for the Demon's.
        believedCharacterId:
          event.characterId === 'drunk'
            ? null
            : event.characterId === 'lunatic'
              ? demonInPlay(state)
              : event.characterId,
      }));
      if (findCharacter(event.characterId)?.team !== 'demon') return assigned;
      // A Demon arrived after the Lunatic: they think they're it.
      const players = { ...assigned.players };
      for (const p of Object.values(players)) {
        if (p.characterId === 'lunatic' && !p.believedCharacterId) {
          players[p.id] = { ...p, believedCharacterId: event.characterId };
        }
      }
      return { ...assigned, players };
    }
    case 'CharacterCleared':
      return updatePlayer(
        { ...state, twinPairs: state.twinPairs.filter((t) => t.ownerId !== event.playerId) },
        event,
        (p) => ({
          ...p,
          characterId: null,
          believedCharacterId: null,
          travellerAlignment: null,
          alignmentOverride: null,
          gainedAbility: null,
          gainedBy: null,
          gainedNight: null,
          gainedDemon: undefined,
        }),
      );
    case 'BagOutsidersSet':
      return state.bag
        ? { ...state, bag: { ...state.bag, outsiderChoices: event.choices } }
        : state;
    case 'BagChosen':
      return {
        ...state,
        // A different bag means handing out again, and it isn't a prepared bag any more (unless
        // that's what this is: PreparedBagChosen comes straight after).
        handedOut: false,
        ...(!sameButTravellers(state.bag?.characterIds ?? [], event.characterIds) && {
          preparedBagId: null,
          preparedBagBy: null,
        }),
        bag: {
          characterIds: [...event.characterIds],
          ...(event.outsiderChoices && { outsiderChoices: event.outsiderChoices }),
          drunkBelieves: event.drunkBelieves,
          pinned: [...(event.pinned ?? [])],
        },
        travellerPlans: plansWhere(state.travellerPlans, (id) => event.characterIds.includes(id)),
      };
    case 'DrunkCharacterChosen':
      // The Drunk (a Townsfolk) and the Lunatic (a Demon) believe they're someone else.
      return updatePlayer(state, event, (p) => {
        if (p.characterId !== 'drunk' && p.characterId !== 'lunatic')
          throw new InvalidEventError(event, 'player is not the Drunk or the Lunatic');
        const duplicate =
          p.characterId === 'drunk' &&
          p.newRole &&
          needsOwnVisit(state, p.id, event.believedCharacterId, p.newRole.source === 'barber');
        return {
          ...p,
          believedCharacterId: event.believedCharacterId,
          ...(duplicate &&
            p.newRole && { newRole: { ...p.newRole, copy: state.characterChanges.length } }),
        };
      });
    case 'TravellerAlignmentSet': {
      const next = updatePlayer(state, event, (p) => ({
        ...p,
        travellerAlignment: event.alignment,
      }));
      // The plan keeps up, so it's still right if the Traveller goes to someone else.
      const characterId = state.players[event.playerId]?.characterId;
      const plan = characterId ? state.travellerPlans[characterId] : undefined;
      return plan
        ? {
            ...next,
            travellerPlans: {
              ...state.travellerPlans,
              [characterId!]: { ...plan, alignment: event.alignment },
            },
          }
        : next;
    }
    case 'TravellerPlanned': {
      if (state.phase.kind !== 'setup') throw new InvalidEventError(event, 'the game has started');
      if (findCharacter(event.characterId)?.team !== 'traveller') {
        throw new InvalidEventError(event, `${event.characterId} isn't a Traveller`);
      }
      const { characterId, playerId, alignment } = event;
      if (playerId !== null) requirePlayer(state, event, playerId);
      // Nobody plays two: another one that was theirs has to be given to someone again.
      const others = plansWhere(
        state.travellerPlans,
        (id, plan) => id !== characterId && (playerId === null || plan.playerId !== playerId),
      );
      return {
        ...state,
        travellerPlans: { ...others, [characterId]: { playerId, alignment } },
      };
    }
    case 'RerollsAllowed': {
      requirePlayer(state, event, event.playerId);
      const rerollsAllowed = { ...state.rerollsAllowed, [event.playerId]: event.rerolls };
      if (event.rerolls === 0) delete rerollsAllowed[event.playerId];
      return { ...state, rerollsAllowed };
    }
    case 'DrawSideSet': {
      requirePlayer(state, event, event.playerId);
      const drawSide = { ...state.drawSide };
      if (event.alignment) drawSide[event.playerId] = event.alignment;
      else delete drawSide[event.playerId];
      return { ...state, drawSide };
    }
    case 'PreparedBagChosen':
      return {
        ...state,
        preparedBagId: event.bagId,
        preparedBagBy:
          event.preparedByName === undefined
            ? null
            : { rosterId: event.preparedBy ?? null, name: event.preparedByName },
      };
    case 'KnavesSet': {
      const second = { rosterId: event.rosterId, name: event.name };
      if (
        !state.storytellerCharacters.includes('knaves') ||
        state.result ||
        (state.phase.kind !== 'setup' && state.knaves) ||
        knavesIssue(state, second)
      )
        throw new InvalidEventError(
          event,
          'Choose two different non-playing Storytellers before starting',
        );
      return { ...state, knaves: { second, liar: event.liar, switchedAt: null } };
    }
    case 'KnavesSwitched': {
      if (!state.knaves || state.phase.kind !== 'night' || !canSwitchKnaves(state))
        throw new InvalidEventError(event, 'Both Storytellers may switch once at dusk');
      return {
        ...state,
        knaves: {
          ...state.knaves,
          liar: state.knaves.liar === 'first' ? 'second' : 'first',
          switchedAt: state.phase.night,
        },
      };
    }
    case 'StorytellerSet':
      if (state.result && state.storyteller)
        throw new InvalidEventError(event, 'this game already has a Storyteller');
      if (!event.rosterId && !event.name.trim()) return { ...state, storyteller: null };
      return {
        ...state,
        storyteller: { rosterId: event.rosterId, name: event.name },
        ...(state.knaves &&
          (!state.storyteller || !sameHost(state.storyteller, event)) && { knaves: null }),
      };
    case 'CharactersHandedOut':
      if (state.phase.kind !== 'setup') throw new InvalidEventError(event, 'the game has started');
      return { ...state, handedOut: true };
    case 'RedHerringSet':
      if (event.playerId !== null) requirePlayer(state, event, event.playerId);
      // A player chosen: the red herring stays with them, whatever their character.
      return { ...state, redHerringId: event.playerId, redHerringRole: null };
    case 'RedHerringRoleSet':
      if (state.phase.kind !== 'setup') throw new InvalidEventError(event, 'the game has started');
      // followRedHerring finds whoever has it.
      return { ...state, redHerringRole: event.characterId, redHerringId: null };
    case 'BluffsSet':
      return { ...state, bluffs: [...event.characterIds] };
    case 'StartingInfoSet':
      for (const id of event.playerIds) requirePlayer(state, event, id);
      return {
        ...state,
        startingInfo: {
          ...state.startingInfo,
          [infoKey(event.characterId, event.playerId)]: {
            shownCharacterId: event.shownCharacterId,
            playerIds: [...event.playerIds],
          },
        },
      };
    case 'StartingInfoCleared': {
      const startingInfo = { ...state.startingInfo };
      delete startingInfo[infoKey(event.characterId, event.playerId)];
      return { ...state, startingInfo };
    }
    case 'NightStarted': {
      const expected =
        state.phase.kind === 'setup' ? 1 : state.phase.kind === 'day' ? state.phase.day + 1 : null;
      if (event.night !== expected)
        throw new InvalidEventError(event, `expected night ${expected}`);
      return {
        ...state,
        phase: { kind: 'night', night: event.night },
        ...(event.night === 1 && {
          players: popePlayers(state),
          stormRecipients: stormRecipients(state),
        }),
        exileCalls: [],
        nominationsOpen: false,
        deadAtDusk: Object.values(state.players)
          .filter((p) => !appearsAlive(p))
          .map((p) => p.id),
        reminders: state.reminders.filter(
          (r) => r.expires !== 'dusk' && (r.untilNight === undefined || r.untilNight > event.night),
        ),
      };
    }
    case 'NightStepCompleted': {
      if (state.phase.kind !== 'night' || state.phase.night !== event.night) {
        throw new InvalidEventError(event, `it isn't night ${event.night}`);
      }
      if (state.completedSteps.some((s) => s.night === event.night && s.stepId === event.stepId)) {
        throw new InvalidEventError(event, `step ${event.stepId} already completed`);
      }
      if (event.result.kind === 'duchess') {
        const { visitorIds, falseInfoId, evil, wrong } = event.result;
        const agreed =
          state.duchess?.day === event.night - 1 ? state.duchess.visitorIds : undefined;
        if (
          event.stepId !== 'duchess' ||
          !state.storytellerCharacters.includes('duchess') ||
          agreed?.length !== 3 ||
          visitorIds.length !== 3 ||
          new Set(visitorIds).size !== 3 ||
          !visitorIds.every((id) => agreed.includes(id) && state.seating.includes(id)) ||
          !visitorIds.includes(falseInfoId) ||
          wrong === evil
        ) {
          throw new InvalidEventError(event, 'invalid Duchess answers');
        }
      }
      if (event.result.kind === 'players' && event.result.grandchildId)
        requirePlayer(state, event, event.result.grandchildId);
      const { wokePlayerId } = event;
      if (wokePlayerId != null) requirePlayer(state, event, wokePlayerId);
      const action = nightAction(state, event);
      const interference = interferenceAtStep(state, event);
      // The Pukka can remove yesterday's poison later tonight. Resolve the
      // Exorcist against the actual choice, before anything else changes.
      const exorcist =
        event.result.kind === 'choice' && isStepOf(event.stepId, 'exorcist') && action
          ? state.players[action.actor.id]
          : undefined;
      const chosen = action?.targets[0];
      const exorcism =
        exorcist &&
        abilityOf(state, exorcist) === 'exorcist' &&
        abilityWorks(state, exorcist.id) &&
        chosen?.characterId &&
        findCharacter(chosen.characterId)?.team === 'demon'
          ? { exorcistId: exorcist.id, demonId: chosen.id }
          : undefined;
      const lunatic =
        event.stepId.startsWith('lunatic') &&
        (event.result.kind === 'choice' || event.result.kind === 'declined')
          ? stepActor(state, event.stepId.replace(/-attack$/, ''))
          : undefined;
      const lunaticTurn =
        lunatic && abilityOf(state, lunatic) === 'lunatic'
          ? {
              playerId: lunatic.id,
              demonIds: abilityWorks(state, lunatic.id)
                ? state.seating.filter((id) => {
                    const p = state.players[id]!;
                    return p.alive && characterOf(p)?.team === 'demon';
                  })
                : [],
            }
          : undefined;
      const step = {
        ...(exorcism && { exorcism }),
        ...(lunaticTurn && { lunaticTurn }),
        ...(action && { action }),
        ...(interference && { interference }),
        night: event.night,
        stepId: event.stepId,
        result: event.result,
        ...(wokePlayerId !== undefined && { wokePlayerId }),
      };
      return {
        ...state,
        beforeStepPlayers: undefined,
        completedSteps: [...state.completedSteps, step],
      };
    }
    case 'DawnReached':
      if (state.phase.kind !== 'night' || state.phase.night !== event.night) {
        throw new InvalidEventError(event, `it isn't night ${event.night}`);
      }
      return {
        ...state,
        phase: { kind: 'day', day: event.night },
        beforeStepPlayers: undefined,
        duchess: null,
        reminders: state.reminders.filter((r) => r.expires !== 'dawn'),
      };
    case 'ReminderAdded': {
      requirePlayer(state, event, event.playerId);
      // The Fibbin's spent token belongs to the game, even on a second device.
      if (event.sourceCharacterId === 'fibbin' && fibbinUse(state)) return state;
      const { reminderId, playerId, label, sourceCharacterId, sourcePlayerId, expires } = event;
      if (event.linkedMinionId) requirePlayer(state, event, event.linkedMinionId);
      // Older Vigormortis attacks recorded the Minion immediately before the poison.
      const previous = state.reminders.at(-1);
      const minion =
        sourceCharacterId === 'vigormortis' && label === 'Poisoned'
          ? (event.linkedMinionId ??
            (previous?.label === 'Has Ability' &&
            previous.sourceCharacterId === sourceCharacterId &&
            previous.sourcePlayerId === sourcePlayerId
              ? previous.playerId
              : undefined))
          : undefined;
      const reminder = {
        ...(minion && { linkedMinionId: minion }),
        id: reminderId,
        phase: state.phase,
        playerId,
        label,
        sourceCharacterId,
        sourcePlayerId,
        expires,
        ...(event.untilNight !== undefined && { untilNight: event.untilNight }),
      };
      const spent =
        label === 'No Ability' &&
        (sourceCharacterId === 'artist' || sourceCharacterId === 'seamstress');
      return {
        ...state,
        savantUseCount: state.savantUseCount + Number(spent),
        reminders: [...state.reminders, reminder],
      };
    }
    case 'ReminderRemoved':
      return { ...state, reminders: state.reminders.filter((r) => r.id !== event.reminderId) };

    case 'NominationsOpened':
    case 'NominationsClosed':
      if (state.phase.kind !== 'day') throw new InvalidEventError(event, "it isn't day");
      return { ...state, nominationsOpen: event.type === 'NominationsOpened' };

    case 'Executed': {
      // By day, or at night for madness (Mutant), which isn't the next day's execution.
      if (state.phase.kind === 'setup')
        throw new InvalidEventError(event, 'the game has not started');
      const player = requirePlayer(state, event, event.playerId);
      const day = state.phase.kind === 'day' ? state.phase.day : null;
      const dies = player.alive && !event.survived;
      const execution = { day, playerId: player.id, died: dies };
      const next = { ...state, executions: [...state.executions, execution] };
      return dies ? kill(next, player.id, 'execution', event) : next;
    }
    case 'TravellerLeft': {
      const player = requirePlayer(state, event, event.playerId);
      if (!isTraveller(player) || !state.seating.includes(player.id))
        throw new InvalidEventError(event, 'not a seated Traveller');
      // Retain the identity for earlier votes, the review and statistics, never as a new death.
      return withSeats(
        {
          ...state,
          twinPairs: state.twinPairs.filter(
            (t) => t.ownerId !== player.id && t.partnerId !== player.id,
          ),
          players: { ...state.players, [player.id]: { ...player, alive: false } },
          donatedTokens: discardTokens(state, player.id),
          angelProtected: state.angelProtected.filter((id) => id !== player.id),
          librarianCases: state.librarianCases.filter((c) => c.playerId !== player.id),
          reminders: afterLosingPlayer(state, player, state.reminders).filter(
            (r) =>
              r.sourceCharacterId === 'fibbin' ||
              (r.playerId !== player.id && r.sourcePlayerId !== player.id),
          ),
        },
        state.seats.filter((id) => id !== player.id),
      );
    }
    case 'ExileFailed':
    case 'Exiled': {
      if (!requirePlayer(state, event, event.playerId).alive) {
        throw new InvalidEventError(event, 'player is already dead');
      }
      const next = { ...state, exileCalls: [...state.exileCalls, event.playerId] };
      return event.type === 'ExileFailed' || event.survived
        ? next
        : kill(next, event.playerId, 'exile', event);
    }
    case 'PlayerDied': {
      if (!requirePlayer(state, event, event.playerId).alive) {
        throw new InvalidEventError(event, 'player is already dead');
      }
      if (event.killerId) requirePlayer(state, event, event.killerId);
      return kill(state, event.playerId, event.cause, event);
    }
    case 'PlayerSeemedToDie': {
      const player = requirePlayer(state, event, event.playerId);
      if (!player.alive || (player.registersDead && !player.freshZombuul)) {
        throw new InvalidEventError(event, 'player is already dead');
      }
      const last = state.executions.at(-1);
      const linked =
        event.cause === 'execution' &&
        last?.playerId === player.id &&
        last.day === (state.phase.kind === 'day' ? state.phase.day : null) &&
        !last.died;
      return {
        ...state,
        executions: linked
          ? [...state.executions.slice(0, -1), { ...last, seeming: true }]
          : state.executions,
        reminders: afterLosingPlayer(state, player, state.reminders),
        players: {
          ...state.players,
          [player.id]: { ...player, registersDead: true, freshZombuul: undefined },
        },
        deaths: [
          ...state.deaths,
          {
            playerId: player.id,
            cause: event.cause,
            phase: state.phase,
            seeming: true,
            ...(event.cause === 'execution' && { executedAs: executionRole(player) }),
          },
        ],
      };
    }
    case 'TorDeathShown': {
      const death = pendingTorReveal(state);
      if (!death || death.playerId !== event.playerId)
        throw new InvalidEventError(event, 'No Tor reveal pending for this player');
      return {
        ...state,
        deaths: state.deaths.map((d) =>
          d === death ? { ...d, tor: { ...death.tor, told: true } } : d,
        ),
      };
    }
    case 'HinduSuccessionSet':
      if (state.phase.kind !== 'setup' || !state.storytellerCharacters.includes('hindu'))
        throw new InvalidEventError(event, 'Hindu is not in setup');
      return { ...state, hinduSuccession: event.enabled };
    case 'HinduReincarnated': {
      const { playerId, characterId, heirId } = event;
      const death = pendingHindu(state);
      if (
        !death ||
        death.playerId !== playerId ||
        !validHinduPick(state, death, characterId, heirId)
      )
        throw new InvalidEventError(event, 'Invalid Hindu choice');
      const before = death.hindu.before;
      const side = alignmentOf(before);
      if (!side || !before.characterId) throw new InvalidEventError(event, 'Unknown previous team');
      // Change the token, keeping the same seat, alignment, history and effects from other players.
      let next = applyOne(state, {
        type: 'CharacterChanged',
        playerId,
        characterId,
        cause: 'hindu',
        alignment: side,
      });
      next = applyOne(next, { type: 'PlayerResurrected', playerId, cause: 'hindu' });
      if (heirId)
        next = applyOne(next, {
          type: 'CharacterChanged',
          playerId: heirId,
          characterId: before.characterId,
          cause: 'hindu',
        });
      return {
        ...next,
        deaths: next.deaths.map((d) =>
          d === death ? { ...d, hindu: { ...death.hindu, travellerId: characterId } } : d,
        ),
      };
    }
    case 'HinduIntroduced': {
      const death = pendingHindu(state);
      if (!death?.hindu.travellerId || death.playerId !== event.playerId)
        throw new InvalidEventError(event, 'No Hindu introduction pending');
      return {
        ...state,
        deaths: state.deaths.map((d) =>
          d === death ? { ...d, hindu: { ...death.hindu, introduced: true } } : d,
        ),
      };
    }
    case 'PlayerResurrected': {
      const player = requirePlayer(state, event, event.playerId);
      if (player.alive && !player.registersDead) {
        throw new InvalidEventError(event, 'player is alive');
      }
      // A second return can repeat a starting visit already completed on this night.
      // Keep the earlier clue in history and give the fresh visit its own step.
      const tonight = state.phase.kind === 'night' ? state.phase.night : null;
      // Look for the unsuffixed visit, even if a later life ended before its own turn.
      const previousId = player.characterId && stepIdOf(player, player.characterId);
      const firstId = previousId?.replace(/@r\d+$/, '');
      const alreadyVisited = state.completedSteps.some(
        (s) => s.night === tonight && (s.stepId === firstId || s.stepId === previousId),
      );
      return {
        ...state,
        players: {
          ...state.players,
          [player.id]: {
            ...player,
            alive: true,
            registersDead: false,
            freshZombuul: undefined,
            ...(state.phase.kind === 'night' &&
              event.cause !== 'hindu' && {
                replacedAbility: false,
                newRole: {
                  night: state.phase.night,
                  source: event.cause,
                  copy: player.newRole?.copy ?? null,
                  ...(alreadyVisited && { returnNumber: state.resurrections.length + 1 }),
                },
                gainedAbility: null,
                gainedBy: null,
                gainedNight: null,
                gainedDemon: undefined,
              }),
          },
        },
        ...resetDeadVote(state, player.id),
        startingInfo: withoutPreparedClues(state, player.id),
        twinPairs: state.twinPairs.filter((t) => t.ownerId !== player.id),
        // An old life cannot resume an effect, even if the player has the same token.
        reminders: state.reminders.filter(
          (r) =>
            r.sourcePlayerId !== player.id &&
            r.linkedMinionId !== player.id &&
            !(
              r.playerId === player.id &&
              r.sourceCharacterId === 'vigormortis' &&
              r.label === 'Has Ability'
            ),
        ),
        resurrections: [
          ...state.resurrections,
          { playerId: player.id, cause: event.cause, phase: state.phase },
        ],
      };
    }
    case 'AlignmentChanged': {
      const player = requirePlayer(state, event, event.playerId);
      const withWake =
        event.cause === 'goon' &&
        state.phase.kind === 'night' &&
        alignmentOf(player) !== event.alignment &&
        !hiddenIdentities(state)
          ? {
              ...state,
              goonWakes: [
                ...state.goonWakes,
                {
                  night: state.phase.night,
                  playerId: player.id,
                  alignment: event.alignment,
                  // Choice effects are applied immediately before the triggering step completes.
                  ...(event.showTeam && { afterStep: state.completedSteps.length }),
                },
              ],
            }
          : state;
      const team = player.characterId ? findCharacter(player.characterId)?.team : undefined;
      const natural = team ? startingAlignment(team) : null;
      if (team === 'traveller') {
        return updatePlayer(withWake, event, (p) => ({
          ...p,
          travellerAlignment: event.alignment,
        }));
      }
      return updatePlayer(withWake, event, (p) => ({
        ...p,
        alignmentOverride: natural && event.alignment !== natural ? event.alignment : null,
      }));
    }
    case 'AbilityGained':
      return updatePlayer(state, event, (p) => ({
        ...p,
        gainedAbility: event.characterId,
        gainedBy: event.cause,
        gainedDemon: undefined,
        gainedNight: state.phase.kind === 'night' ? state.phase.night : null,
      }));
    case 'DoomsayerCalled': {
      const { callerId, targetId, alignment } = event;
      if (
        state.phase.kind !== 'day' ||
        !doomsayerTargets(state, callerId, alignment).some((p) => p.id === targetId)
      )
        throw new InvalidEventError(event, 'invalid Doomsayer call');
      const record = { day: state.phase.day, callerId, targetId, alignment };
      return { ...state, doomsayerCalls: [...state.doomsayerCalls, record] };
    }
    case 'MoonchildChose': {
      if (state.phase.kind !== 'day') throw new InvalidEventError(event, "it isn't day");
      requirePlayer(state, event, event.moonchildId);
      requirePlayer(state, event, event.chosenId);
      const record = {
        day: state.phase.day,
        moonchildId: event.moonchildId,
        ...(event.good !== undefined && { good: event.good }),
        chosenId: event.chosenId,
      };
      return { ...state, moonchildChoices: [...state.moonchildChoices, record] };
    }
    case 'MastermindTriggered':
      if (state.phase.kind !== 'day') throw new InvalidEventError(event, "it isn't day");
      return {
        ...state,
        mastermind: {
          day: state.phase.day,
          holders: state.seating.filter((id) => workingMastermind(state, id)),
        },
      };
    case 'PlayerRevived': {
      const player = requirePlayer(state, event, event.playerId);
      if (player.alive) throw new InvalidEventError(event, 'player is alive');
      const last = state.deaths.findLastIndex((d) => d.playerId === player.id);
      return {
        ...state,
        players: { ...state.players, [player.id]: { ...player, alive: true } },
        ...resetDeadVote(state, player.id),
        deaths: state.deaths.filter((_, i) => i !== last),
      };
    }
    case 'SeatsSwapped':
    case 'MatronChose': {
      const { matronId, pairs, worked } =
        event.type === 'SeatsSwapped'
          ? { matronId: null, pairs: [event.playerIds], worked: true }
          : event;
      if (matronId !== null) requirePlayer(state, event, matronId);
      let seats = state.seats;
      for (const [a, b] of pairs) {
        requirePlayer(state, event, a);
        requirePlayer(state, event, b);
        if (a === b) throw new InvalidEventError(event, 'a player swaps with someone else');
        if (worked) seats = seats.map((id) => (id === a ? b : id === b ? a : id));
      }
      return {
        ...withSeats(state, seats),
        matronTurns: [...state.matronTurns, { matronId, pairs, worked, phase: state.phase }],
      };
    }
    case 'SlayerShot':
      // Recorded for the game history. Its effects (death, No Ability) are separate events.
      requirePlayer(state, event, event.slayerId);
      requirePlayer(state, event, event.targetId);
      return state;
    case 'VirginNominated':
      requirePlayer(state, event, event.virginId);
      requirePlayer(state, event, event.nominatorId);
      return state;
    case 'CharacterChanged': {
      const player = requirePlayer(state, event, event.playerId);
      const change = {
        playerId: player.id,
        from: player.characterId,
        wasEvil: alignmentOf(player) === 'evil',
        to: event.characterId,
        cause: event.cause,
        phase: state.phase,
        afterStep: state.completedSteps.length,
      };
      // Alignment stays what it was unless the ability says otherwise.
      const alignment = event.alignment ?? alignmentOf(player);
      const tonight = state.phase.kind === 'night' ? state.phase.night : null;
      const team = findCharacter(event.characterId)?.team;
      const natural = team ? startingAlignment(team) : null;
      // A Scarlet Woman can become a second living Zombuul. Each needs a stable
      // turn even if the seats change or one of them dies before the other.
      const secondZombuul =
        event.cause === 'scarletwoman' &&
        event.characterId === 'zombuul' &&
        state.seating.some(
          (id) => state.players[id]?.alive && state.players[id]?.characterId === 'zombuul',
        );
      return {
        ...state,
        donatedTokens: discardTokens(state, player.id),
        startingInfo: withoutPreparedClues(state, player.id),
        players: {
          ...state.players,
          [player.id]: {
            ...player,
            characterId: event.characterId,
            believedCharacterId: event.characterId === 'drunk' ? null : event.characterId,
            // A Traveller's side is their own (a Demon swapped into the Apprentice by the Snake
            // Charmer, say): anyone else's is their character's, unless it's been changed.
            ...(team === 'traveller'
              ? { travellerAlignment: alignment, alignmentOverride: null }
              : {
                  alignmentOverride:
                    alignment && natural && alignment !== natural ? alignment : null,
                }),
            // A new character means a new ability: a Philosopher's gained one is gone.
            gainedAbility: null,
            gainedBy: null,
            gainedNight: null,
            gainedDemon: undefined,
            // A public death marker survives a token change. The new ability starts fresh.
            freshZombuul:
              player.registersDead && event.characterId === 'zombuul' ? true : undefined,
            popeCopy: undefined,
            replacedAbility: false,
            newRole: secondZombuul
              ? {
                  night: state.phase.kind === 'day' ? state.phase.day : (tonight ?? 1),
                  source: event.cause,
                  copy: state.characterChanges.length + 1,
                }
              : ['cacklejack', 'pithag', 'barber'].includes(event.cause) &&
                  state.phase.kind === 'night'
                ? {
                    night: state.phase.night,
                    source: event.cause,
                    copy: needsOwnVisit(
                      state,
                      player.id,
                      event.characterId,
                      event.cause === 'barber',
                    )
                      ? state.characterChanges.length + 1
                      : null,
                  }
                : undefined,
          },
        },
        characterChanges: [...state.characterChanges, change],
        twinPairs: state.twinPairs.filter((t) => t.ownerId !== player.id),
        // A fresh character gains a fresh use. Game-wide uses belong to their
        // Fabled, even when the token sits beside the affected player.
        reminders: state.reminders.filter((r) => {
          if (
            r.playerId === player.id &&
            r.label === 'No Ability' &&
            r.sourceCharacterId !== 'fibbin'
          )
            return false;
          if (
            (player.characterId === 'mastermind' || team !== 'minion') &&
            r.playerId === player.id &&
            r.label === 'Has Ability' &&
            r.sourceCharacterId === 'vigormortis'
          )
            return false;
          if (
            r.linkedMinionId === player.id &&
            (team !== 'minion' || player.characterId === 'mastermind')
          )
            return false;
          return r.sourcePlayerId !== player.id;
        }),
      };
    }
    case 'TwinChosen': {
      if (event.playerId !== null) requirePlayer(state, event, event.playerId);
      // An old choice was for the only Evil Twin. Never copy it to a second holder.
      const candidates = event.ownerId
        ? [event.ownerId]
        : state.seating.filter((id) => abilityOf(state, state.players[id]!) === 'eviltwin');
      const ownerId = candidates.length === 1 ? candidates[0] : undefined;
      if (!ownerId) return state;
      const owner = requirePlayer(state, event, ownerId);
      if (abilityOf(state, owner) !== 'eviltwin') return state;
      const twinPairs = state.twinPairs.filter((t) => t.ownerId !== ownerId);
      if (event.playerId !== null) twinPairs.push({ ownerId, partnerId: event.playerId });
      return { ...state, twinPairs };
    }
    case 'DayFlagSet': {
      if (state.phase.kind !== 'day') throw new InvalidEventError(event, "it isn't day");
      if (event.flag === 'gossipTrue') {
        const day = state.phase.day;
        if (!event.playerId)
          return withDayFlags(state, day, { gossipTrue: event.value, gossipIds: undefined });
        requirePlayer(state, event, event.playerId);
        const flags = state.dayFlags[day];
        const speakers = new Set(
          flags?.gossipIds ??
            (flags?.gossipTrue
              ? state.seating.filter((id) => actsAs(state.players[id]!) === 'gossip')
              : []),
        );
        if (event.value) speakers.add(event.playerId);
        else speakers.delete(event.playerId);
        return withDayFlags(state, day, {
          gossipTrue: speakers.size > 0,
          gossipIds: [...speakers],
        });
      }
      return withDayFlags(state, state.phase.day, { [event.flag]: event.value });
    }
    case 'JudgeRuled': {
      if (state.phase.kind !== 'day') throw new InvalidEventError(event, "it isn't day");
      requirePlayer(state, event, event.judgeId);
      requirePlayer(state, event, event.nomineeId);
      if (!event.worked || event.verdict !== 'fail') return state;
      const day = state.phase.day;
      const pardon = { day, nomineeId: event.nomineeId, afterExecution: !!executionOn(state, day) };
      return { ...state, pardons: [...state.pardons, pardon] };
    }
    case 'NominationMade': {
      if (state.phase.kind !== 'day') throw new InvalidEventError(event, "it isn't day");
      if (state.nominations.some((n) => n.id === event.nominationId)) {
        throw new InvalidEventError(event, 'nomination exists');
      }
      requirePlayer(state, event, event.nominatorId);
      requirePlayer(state, event, event.nomineeId);
      const day = state.phase.day;
      const byMinion = characterOf(state.players[event.nominatorId]!)?.team === 'minion';
      const nomination: Nomination = {
        id: event.nominationId,
        day,
        afterExecution: executionOn(state, day) !== undefined,
        nominatorId: event.nominatorId,
        nomineeId: event.nomineeId,
        nomineeAlignment: alignmentOf(state.players[event.nomineeId]!),
        nominatorCharacter: state.players[event.nominatorId]!.characterId,
        ...(!executionOn(state, day) &&
          state.players[event.nominatorId]!.characterId === 'bishop' &&
          storytellerNominates(state) && { byStoryteller: true as const }),
        nominatedOutsider: characterOf(state.players[event.nomineeId]!)?.team === 'outsider',
        evilVoterIds: [],
        outsiderVoterIds: [],
        voterIds: [],
        votesNeeded: votesToPutOnBlock(state),
        byMinion,
        demonVoterIds: [],
        ghostVoterIds: [],
        weights: {},
      };
      return withDayFlags(
        { ...state, nominations: [...state.nominations, nomination] },
        day,
        byMinion ? { minionNominated: true } : {},
      );
    }
    case 'FerrymanDecided': {
      const offer = ferrymanOffer(state);
      if (!offer || offer.returned)
        throw new InvalidEventError(event, 'the Ferryman is unavailable');
      return {
        ...state,
        ferryman: { day: offer.day, returned: event.finalDay ? offer.ids : null },
      };
    }
    case 'DeadVoteSet': {
      if (
        state.phase.kind !== 'day' ||
        deadVoteChange(state, event.playerId)?.spent !== event.spent
      )
        throw new InvalidEventError(event, 'this dead vote cannot be changed');
      return {
        ...state,
        manualDeadVotes: event.spent
          ? [...state.manualDeadVotes, { playerId: event.playerId, day: state.phase.day }]
          : state.manualDeadVotes.filter((m) => m.playerId !== event.playerId),
      };
    }
    case 'VoteTokenGiven': {
      requirePlayer(state, event, event.beggarId);
      requirePlayer(state, event, event.playerId);
      return {
        ...state,
        donatedTokens: [
          ...state.donatedTokens,
          {
            donorId: event.playerId,
            beggarId: event.beggarId,
            spentOn: null,
            day: state.phase.kind === 'day' ? state.phase.day : 0,
          },
        ],
      };
    }
    case 'BeggarVoted': {
      requirePlayer(state, event, event.beggarId);
      return { ...state, donatedTokens: spendToken(state, event.beggarId, null) };
    }
    case 'VoteRecorded': {
      const nomination = requireNomination(state, event, event.nominationId);
      requirePlayer(state, event, event.voterId);
      const voter = state.players[event.voterId]!;
      const without = (ids: readonly PlayerId[]) => ids.filter((id) => id !== voter.id);
      if (event.fixedRound && event.voted && !canVote(state, nomination, voter.id))
        throw new InvalidEventError(event, 'this player cannot vote on this nomination');
      // Keep pre-change recordings faithful to their original per-hand calculation.
      const round = event.fixedRound && nomination.round ? nomination.round : votingRound(state);
      const atVote = round.voters.find((v) => v.id === voter.id);
      const isDemon = atVote?.demon ?? characterOf(voter)?.team === 'demon';
      const alive = atVote?.alive ?? appearsAlive(voter);
      const previousWeight = event.fixedRound ? nomination.weights[voter.id] : undefined;
      const update = (ids: PlayerId[], applies: boolean) => [
        ...without(ids),
        ...(event.voted && applies ? [voter.id] : []),
      ];
      const history = {
        evilVoterIds: update(
          nomination.evilVoterIds,
          atVote?.evil ?? alignmentOf(voter) === 'evil',
        ),
        outsiderVoterIds: update(
          nomination.outsiderVoterIds,
          atVote?.outsider ?? characterOf(voter)?.team === 'outsider',
        ),
        demonVoterIds: update(nomination.demonVoterIds, isDemon),
      };
      const next: Nomination = event.voted
        ? {
            ...nomination,
            round,
            weights: {
              ...nomination.weights,
              [voter.id]: previousWeight ?? voteWeight(state, voter.id),
            },
            votesNeeded: votesToPutOnBlock(state, round),
            voterIds: [...without(nomination.voterIds), voter.id],
            ...history,
            // With the Voudon, the dead vote without using up their ghost vote.
            ghostVoterIds: [
              ...without(nomination.ghostVoterIds),
              ...(alive || round.voudonId ? [] : [voter.id]),
            ],
          }
        : {
            ...nomination,
            voterIds: without(nomination.voterIds),
            ...history,
            ghostVoterIds: without(nomination.ghostVoterIds),
          };
      const after = {
        ...state,
        donatedTokens: !event.voted
          ? state.donatedTokens.map((t) =>
              t.beggarId === voter.id && t.spentOn === next.id ? { ...t, spentOn: null } : t,
            )
          : (atVote?.beggar ?? voter.characterId === 'beggar') &&
              alive &&
              !nomination.voterIds.includes(voter.id)
            ? spendToken(state, voter.id, next.id)
            : state.donatedTokens,
        nominations: state.nominations.map((n) => (n.id === next.id ? next : n)),
      };
      // Only a Demon's vote changes this: anything the Storyteller marked by hand stays.
      if (event.voted) return isDemon ? withDayFlags(after, next.day, { demonVoted: true }) : after;
      return nomination.demonVoterIds.includes(voter.id)
        ? withDayFlags(after, next.day, { demonVoted: demonVotedOn(after, next.day) })
        : after;
    }
    case 'NominationRemoved': {
      const removed = requireNomination(state, event, event.nominationId);
      const after = {
        ...state,
        donatedTokens: state.donatedTokens.map((t) =>
          t.spentOn === removed.id ? { ...t, spentOn: null } : t,
        ),
        nominations: state.nominations.filter((n) => n.id !== removed.id),
      };
      return withDayFlags(after, removed.day, {
        ...(removed.byMinion && {
          minionNominated: after.nominations.some((n) => n.day === removed.day && n.byMinion),
        }),
        ...(removed.demonVoterIds.length > 0 && { demonVoted: demonVotedOn(after, removed.day) }),
      });
    }
    case 'PhilosopherChose': {
      const player = requirePlayer(state, event, event.playerId);
      const replaced = player.gainedBy === 'philosopher';
      // Clear only the old loan's effects and spent uses. A new selection can
      // legitimately be the same once-per-game ability again.
      const fresh = replaced
        ? {
            ...state,
            reminders: state.reminders.filter((r) => {
              if (
                r.sourcePlayerId === player.id &&
                (r.sourceCharacterId === 'philosopher' ||
                  r.sourceCharacterId === player.gainedAbility)
              )
                return false;
              return !(
                r.playerId === player.id &&
                r.label === 'No Ability' &&
                (r.sourceCharacterId === 'philosopher' ||
                  r.sourceCharacterId === player.gainedAbility)
              );
            }),
          }
        : state;
      return updatePlayer({ ...fresh, savantUseCount: state.savantUseCount + 1 }, event, (p) => ({
        ...p,
        gainedAbility: event.characterId,
        gainedBy: 'philosopher',
        gainedDemon:
          event.characterId === 'lunatic' &&
          event.believedDemon &&
          findCharacter(event.believedDemon)?.team === 'demon'
            ? event.believedDemon
            : undefined,
        gainedNight: state.phase.kind === 'night' ? state.phase.night : null,
        replacedAbility: replaced,
      }));
    }
    case 'JugglerGuessed': {
      if (state.phase.kind !== 'day') throw new InvalidEventError(event, "it isn't day");
      requirePlayer(state, event, event.jugglerId);
      const day = state.phase.day;
      const correct = event.guesses.filter(
        (g) => state.players[g.playerId]?.characterId === g.characterId,
      ).length;
      const record = {
        day,
        jugglerId: event.jugglerId,
        guesses: event.guesses.map((g) => ({ ...g })),
        correct,
        real: canJuggleToday(state, state.players[event.jugglerId]!, day),
        ...(!state.players[event.jugglerId]!.alive &&
          abilityOf(state, state.players[event.jugglerId]!) === 'juggler' && { whileDead: true }),
      };
      return {
        ...state,
        jugglerGuesses: [
          ...state.jugglerGuesses.filter(
            (j) => !(j.day === record.day && j.jugglerId === record.jugglerId),
          ),
          record,
        ],
      };
    }
    case 'ZenomancerGoalSet':
    case 'ZenomancerGoalAchieved':
    case 'ZenomancerCluePrepared':
    case 'ZenomancerClueGiven':
    case 'ZenomancerGoalRemoved': {
      const zenomancerGoals = updateGoals(state, event);
      if (!zenomancerGoals)
        throw new InvalidEventError(event, 'No matching Zenomancer goal or player');
      return { ...state, zenomancerGoals };
    }
    case 'SavantTold': {
      requirePlayer(state, event, event.savantId);
      if (state.phase.kind !== 'day') return state;
      const day = state.phase.day;
      return {
        ...state,
        // One visit a day: told again means the last one was a slip.
        savantVisits: [
          ...state.savantVisits.filter((v) => !(v.day === day && v.savantId === event.savantId)),
          {
            day,
            savantId: event.savantId,
            statements: event.statements.map((text, i) => ({
              text,
              truth: event.truths?.[i] ?? null,
            })),
          },
        ],
      };
    }
    case 'AttackChanged':
      requirePlayer(state, event, event.demonId);
      requirePlayer(state, event, event.targetId);
      if (event.redirectId) requirePlayer(state, event, event.redirectId);
      return state;
    case 'TeamChangeBlocked':
      for (const id of event.playerIds) requirePlayer(state, event, id);
      return state;
    case 'TeaLadySaved':
      requirePlayer(state, event, event.playerId);
      requirePlayer(state, event, event.ladyId);
      return state;
    case 'LibrarianRuling':
    case 'StormCatcherSaved':
    case 'KnaveAnswered':
      requirePlayer(state, event, event.playerId);
      return state;
    case 'ArtistAnswered':
      requirePlayer(state, event, event.artistId);
      return state;
    case 'KlutzChose':
      requirePlayer(state, event, event.klutzId);
      requirePlayer(state, event, event.chosenId);
      return state;
    case 'StormCatcherNamed':
      if (
        !state.storytellerCharacters.includes('stormcatcher') ||
        (state.phase.kind !== 'setup' && (state.stormCatcher || !event.characterId)) ||
        (event.characterId !== null && !stormChoices(gameScript(state)).includes(event.characterId))
      )
        throw new InvalidEventError(
          event,
          'Choose a good character on the Storm Catcher script during setup',
        );
      return { ...state, stormCatcher: event.characterId };
    case 'BootleggerSet':
      if (
        state.phase.kind !== 'setup' ||
        !state.storytellerCharacters.includes('bootlegger') ||
        !validSupplement(state.scriptId, event.choices, state.customScript)
      )
        throw new InvalidEventError(event, 'Invalid Bootlegger choices');
      return {
        ...state,
        bootlegger: event.choices,
        stormCatcher:
          state.stormCatcher &&
          stormChoices(gameScript({ ...state, bootlegger: event.choices })).includes(
            state.stormCatcher,
          )
            ? state.stormCatcher
            : null,
      };
    case 'StorytellerCharacterAdded': {
      const team = findCharacter(event.characterId)?.team;
      if (team !== 'fabled' && team !== 'loric') {
        throw new InvalidEventError(event, `${event.characterId} isn't a Fabled or Loric`);
      }
      if (state.storytellerCharacters.includes(event.characterId)) {
        throw new InvalidEventError(event, `${event.characterId} is already in play`);
      }
      return {
        ...state,
        storytellerCharacters: [...state.storytellerCharacters, event.characterId],
      };
    }
    case 'DuchessVisitorsSet': {
      const { visitorIds, falseInfoId } = event;
      if (
        state.phase.kind !== 'day' ||
        !state.storytellerCharacters.includes('duchess') ||
        new Set(visitorIds).size !== visitorIds.length ||
        !visitorIds.every((id) => state.seating.includes(id)) ||
        (falseInfoId !== null && (visitorIds.length !== 3 || !visitorIds.includes(falseInfoId)))
      ) {
        throw new InvalidEventError(event, 'invalid Duchess visitors');
      }
      return { ...state, duchess: { day: state.phase.day, visitorIds, falseInfoId } };
    }
    case 'StorytellerCharacterRemoved':
      return {
        ...state,
        ...(state.bag?.outsiderChoices?.[event.characterId] !== undefined && {
          bag: {
            ...state.bag,
            outsiderChoices: Object.fromEntries(
              Object.entries(state.bag.outsiderChoices).filter(([id]) => id !== event.characterId),
            ),
          },
        }),
        ...(event.characterId === 'duchess' && { duchess: null }),
        ...(event.characterId === 'angel' && { angelProtected: [] }),
        ...(state.phase.kind === 'setup' &&
          event.characterId === 'revolutionary' && {
            revolutionaries: null,
            revolutionaryDraw: null,
            revolutionaryWakeTogether: null,
          }),
        ...(event.characterId === 'hindu' && { hinduSuccession: false }),
        ...(event.characterId === 'knaves' && { knaves: null }),
        ...(event.characterId === 'bootlegger' && {
          bootlegger: null,
          ...(state.bootlegger?.characterIds.includes(state.stormCatcher ?? '') && {
            stormCatcher: null,
          }),
        }),
        ...(event.characterId === 'stormcatcher' && { stormCatcher: null, stormRecipients: [] }),
        ...(event.characterId === 'hellslibrarian' && { librarianCases: [] }),
        ...(event.characterId === 'zenomancer' && { zenomancerGoals: [] }),
        storytellerCharacters: state.storytellerCharacters.filter((c) => c !== event.characterId),
      };
    case 'FiascoReminderSet':
      return { ...state, fiascoReminder: event.mode };
    case 'AngelProtectionSet': {
      const ids = event.playerIds;
      if (
        !state.storytellerCharacters.includes('angel') ||
        new Set(ids).size !== ids.length ||
        ids.some((id) => !canProtect(state, id) && !state.angelProtected.includes(id))
      )
        throw new InvalidEventError(event, 'choose seated players for the Angel');
      return { ...state, angelProtected: [...ids] };
    }
    case 'AngelConsequenceSet': {
      const { deathIndex, reminder } = event;
      const death = state.deaths[deathIndex];
      if (!death || death.angel === undefined)
        throw new InvalidEventError(event, 'no Angel decision for this death');
      const deaths = [...state.deaths];
      const updated = { ...death };
      if (reminder) {
        requirePlayer(state, event, reminder.playerId);
        const due =
          death.angel?.when === reminder.when
            ? death.angel.due
            : consequenceDueRound(state, reminder.when);
        updated.angel = { ...reminder, due };
      } else delete updated.angel;
      deaths[deathIndex] = updated;
      return { ...state, deaths };
    }
    case 'LibrarianConsequenceSet': {
      const { playerId, reminderId, reminder } = event;
      const previous = state.librarianCases.find((c) => c.reminderId === reminderId);
      if (
        !canRecordSilence(state, playerId) ||
        (previous && previous.playerId !== playerId) ||
        (!previous && reminder === null)
      )
        throw new InvalidEventError(event, 'no matching Hell’s Librarian decision');
      if (reminder === null)
        return { ...state, librarianCases: state.librarianCases.filter((c) => c !== previous) };
      const entry = {
        reminderId,
        playerId,
        reminder:
          reminder === 'later'
            ? null
            : {
                ...reminder,
                due:
                  previous?.reminder?.when === reminder.when
                    ? previous.reminder.due
                    : consequenceDueRound(state, reminder.when),
              },
      };
      return {
        ...state,
        librarianCases: previous
          ? state.librarianCases.map((c) => (c === previous ? entry : c))
          : [...state.librarianCases, entry],
      };
    }
    case 'MvpSet':
      if (!state.result) throw new InvalidEventError(event, 'the game is still in progress');
      if (event.playerId !== null) requirePlayer(state, event, event.playerId);
      if (event.declined && event.playerId !== null)
        throw new InvalidEventError(event, 'cannot both award and decline MVP');
      return { ...state, mvpId: event.declined ? null : (event.playerId ?? undefined) };
    case 'GameEnded':
      if (state.result) throw new InvalidEventError(event, 'the game is already over');
      if (state.fiddler && fiddlerResult(state)?.winner !== event.winner)
        throw new InvalidEventError(event, 'the Fiddler vote must decide the winner');
      return { ...state, result: { winner: event.winner, reason: event.reason } };
    default:
      return assertNever(event);
  }
}

/** Changes a day's notes. Recording anything at all means that day has been kept track of. */
function withDayFlags(
  state: GameState,
  day: number,
  flags: Partial<GameState['dayFlags'][number]>,
): GameState {
  const current = state.dayFlags[day] ?? {
    demonVoted: false,
    minionNominated: false,
    gossipTrue: false,
  };
  return { ...state, dayFlags: { ...state.dayFlags, [day]: { ...current, ...flags } } };
}

function demonVotedOn(state: GameState, day: number): boolean {
  return state.nominations.some((n) => n.day === day && n.demonVoterIds.length > 0);
}

function requireNomination(state: GameState, event: GameEvent, id: string): Nomination {
  const nomination = state.nominations.find((n) => n.id === id);
  if (!nomination) throw new InvalidEventError(event, `no nomination ${id}`);
  return nomination;
}

/** The Demon in play (a player's, else the bag's), for the Lunatic to believe they are. */
function demonInPlay(state: GameState): string | null {
  const isDemon = (id: string | null) => !!id && findCharacter(id)?.team === 'demon';
  const held = Object.values(state.players).find((p) => isDemon(p.characterId));
  return held?.characterId ?? state.bag?.characterIds.find(isDemon) ?? null;
}

/** Marks a living player dead and records how. */
function discardTokens(state: GameState, id: PlayerId) {
  return state.donatedTokens.map((t) => (t.beggarId === id ? { ...t, beggarId: null } : t));
}
function spendToken(state: GameState, id: PlayerId, nominationId: string | null) {
  const first = state.donatedTokens.find((t) => t.beggarId === id && !t.spentOn);
  return state.donatedTokens.map((t) =>
    t === first ? { ...t, beggarId: nominationId ? id : null, spentOn: nominationId } : t,
  );
}
// Reaching three by death or departure ends all Witch curses. A later arrival
// or resurrection cannot bring them back.
function afterLosingPlayer(
  state: GameState,
  player: PlayerState,
  reminders: GameState['reminders'],
) {
  if (
    !registersAlive(state, player) ||
    !reminders.some((r) => r.label === 'Cursed') ||
    livingCounts(state, 'ability').alive !== 4
  )
    return reminders;
  return reminders.filter((r) => r.sourceCharacterId !== 'witch' || r.label !== 'Cursed');
}

function executionRole({ characterId, believedCharacterId, gainedAbility, gainedBy }: PlayerState) {
  return { characterId, believedCharacterId, gainedAbility, gainedBy };
}

function kill(
  state: GameState,
  playerId: PlayerId,
  cause: DeathCause,
  { killerId, outsiderForGodfather }: { killerId?: PlayerId; outsiderForGodfather?: boolean },
): GameState {
  const player = state.players[playerId]!;
  const number = cause === 'left' ? null : hinduNumber(state);
  const countedAlive = registersAlive(state, player);
  const side = cause !== 'left' && hiddenIdentities(state) && alignmentOf(player);
  // The Pukka's victim is still poisoned for their death clue. A redirect
  // can kill a healthy player instead, so check the actual victim at death.
  const pukkaClue =
    cause === 'demon' &&
    state.phase.kind === 'night' &&
    (actsAs(player) === 'sage' || actsAs(player) === 'ravenkeeper') &&
    !abilityStatus(state, playerId).soberAndHealthy &&
    remindersOn(state, playerId).some(
      (r) =>
        r.sourceCharacterId === 'pukka' &&
        r.label === 'Poisoned' &&
        (!killerId || r.sourcePlayerId === killerId),
    );
  // The Djinn lets only the Mastermind's active ability outlast the Vigormortis.
  // Keep other effects, including the neighbour's poison, tied to the Demon.
  const reminders =
    player.characterId === 'vigormortis'
      ? state.reminders.flatMap((r) => {
          if (r.sourcePlayerId !== playerId || r.sourceCharacterId !== 'vigormortis') return [r];
          // End this life’s links permanently, including before a Bone Collector visit.
          // The Mastermind jinx preserves the Minion’s ability only.
          if (r.label === 'Poisoned') return [];
          if (r.label !== 'Has Ability') return [r];
          return state.players[r.playerId]?.characterId === 'mastermind' && reminderActive(state, r)
            ? [{ ...r, sourcePlayerId: null }]
            : [];
        })
      : state.reminders;
  return {
    ...state,
    reminders: afterLosingPlayer(state, player, reminders),
    ...(cause === 'left' && {
      librarianCases: state.librarianCases.filter((c) => c.playerId !== playerId),
    }),
    players: { ...state.players, [playerId]: { ...player, alive: false } },
    donatedTokens: discardTokens(state, playerId),
    deaths: [
      ...state.deaths,
      {
        playerId,
        cause,
        phase: state.phase,
        ...(killerId && { killerId }),
        ...(pukkaClue && { pukkaClue: true as const }),
        ...(!countedAlive && { alreadyRegisteredDead: true }),
        ...(state.phase.kind === 'day' &&
          cause !== 'left' &&
          (outsiderForGodfather ?? characterOf(player)?.team === 'outsider') && {
            outsider: true as const,
          }),
        ...(cause === 'demon' && actsAs(player) === 'sage' && { sage: true as const }),
        ...(cause === 'execution' && countedAlive && { executedAs: executionRole(player) }),
        ...(cause !== 'left' && actsAs(player) === 'ravenkeeper' && { ravenkeeper: true as const }),
        ...(cause !== 'left' &&
          !number &&
          abilityOf(state, player) === 'barber' &&
          abilityWorks(state, player.id) && { barber: true as const }),
        ...(side &&
          player.characterId && { tor: { characterId: player.characterId, alignment: side } }),
        ...(number && { hindu: { number, before: player } }),
        ...(cause !== 'left' && state.angelProtected.includes(playerId) && { angel: null }),
      },
    ],
  };
}

/** Only the returning holder's keyed choices expire. Keep other copies and the log intact. */
function withoutPreparedClues(state: GameState, id: PlayerId) {
  return Object.fromEntries(
    Object.entries(state.startingInfo).filter(([key]) => {
      const at = key.indexOf('@');
      return at < 0 || key.slice(at + 1) !== id;
    }),
  );
}

/** A later death gives a fresh token. Keep previous tallies and gifts already received. */
function resetDeadVote(state: GameState, playerId: PlayerId) {
  return {
    manualDeadVotes: state.manualDeadVotes.filter((m) => m.playerId !== playerId),
    donatedTokens: state.donatedTokens.map((t) =>
      t.donorId === playerId ? { ...t, donorId: null } : t,
    ),
    nominations: state.nominations.map((n) => ({
      ...n,
      ghostVoterIds: n.ghostVoterIds.filter((id) => id !== playerId),
    })),
  };
}

function newPlayer(id: PlayerId, name: string, rosterId: string | null): PlayerState {
  return {
    id,
    name,
    rosterId,
    characterId: null,
    believedCharacterId: null,
    travellerAlignment: null,
    alignmentOverride: null,
    gainedAbility: null,
    gainedBy: null,
    gainedNight: null,
    gainedDemon: undefined,
    alive: true,
    registersDead: false,
  };
}

/** Sets the seat layout, keeping the compact clockwise `seating` in step with it. */
function withSeats(state: GameState, seats: Array<PlayerId | null>): GameState {
  return { ...state, seats, seating: seats.filter((id): id is PlayerId => id !== null) };
}

/** Removes a player and everything that refers to them. */
function withoutPlayer(
  state: GameState,
  playerId: PlayerId,
  seats: Array<PlayerId | null>,
): GameState {
  const players = { ...state.players };
  delete players[playerId];
  const rerollsAllowed = { ...state.rerollsAllowed };
  delete rerollsAllowed[playerId];
  const drawSide = { ...state.drawSide };
  delete drawSide[playerId];
  // A Traveller that was for them has to be given to someone else.
  const travellerPlans = plansWhere(state.travellerPlans, (_, plan) => plan.playerId !== playerId);
  const startingInfo = Object.fromEntries(
    Object.entries(state.startingInfo)
      // Their own info (for an ability they gained) goes with them.
      .filter(([k]) => !k.endsWith(`@${playerId}`))
      .map(([k, info]) => [
        k,
        { ...info, playerIds: info.playerIds.filter((id) => id !== playerId) },
      ]),
  );
  return withSeats(
    {
      ...state,
      players,
      rerollsAllowed,
      drawSide,
      travellerPlans,
      twinPairs: state.twinPairs.filter((t) => t.ownerId !== playerId && t.partnerId !== playerId),
      redHerringId: state.redHerringId === playerId ? null : state.redHerringId,
      angelProtected: state.angelProtected.filter((id) => id !== playerId),
      ...(state.phase.kind === 'setup' &&
        state.revolutionaries?.includes(playerId) && {
          revolutionaries: null,
          revolutionaryDraw: null,
          revolutionaryWakeTogether: null,
        }),
      startingInfo,
      reminders: state.reminders.filter((r) => r.playerId !== playerId),
    },
    seats,
  );
}

function insertAt<T>(list: readonly T[], index: number, item: T): T[] {
  const i = Math.max(0, Math.min(index, list.length));
  return [...list.slice(0, i), item, ...list.slice(i)];
}

function requirePlayer(state: GameState, event: GameEvent, playerId: PlayerId): PlayerState {
  const player = state.players[playerId];
  if (!player) throw new InvalidEventError(event, `unknown player ${playerId}`);
  return player;
}

function workingMastermind(state: GameState, id: string) {
  const p = state.players[id];
  return (
    p && abilityOf(state, p) === 'mastermind' && hasAbility(state, id) && abilityWorks(state, id)
  );
}

// A Barber swap briefly has two copies of a single role. Count the tokens
// before either moves, including the Drunk's apparent Townsfolk. A new
// starting clue needs its own turn even if the last holder already got one.
function needsOwnVisit(state: GameState, playerId: string, role: string, swap: boolean) {
  const phase = state.phase;
  if (
    phase.kind === 'night' &&
    state.completedSteps.some((s) => s.night === phase.night && s.stepId === role)
  ) {
    const sheet = gameScript(state);
    if (startsWithVisit(role, masterNightOrder('first', sheet), masterNightOrder('other', sheet)))
      return true;
  }
  const copies = Object.values(
    swap ? (state.beforeStepPlayers ?? state.players) : state.players,
  ).filter(
    (p) =>
      (swap || p.id !== playerId) && (p.characterId === role || p.believedCharacterId === role),
  );
  return copies.length > (swap ? 1 : 0);
}

function updatePlayer(
  state: GameState,
  event: GameEvent & { playerId: PlayerId },
  update: (player: PlayerState) => PlayerState,
): GameState {
  const player = requirePlayer(state, event, event.playerId);
  return { ...state, players: { ...state.players, [player.id]: update(player) } };
}

function assertNever(value: never): never {
  throw new Error(`Unhandled event: ${JSON.stringify(value)}`);
}
