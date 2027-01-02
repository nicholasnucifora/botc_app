import { TRAVELLERS, getCharacter } from '../../data/characters';
import type { Script } from '../../data/scripts';
import { movedPoison, movePoison } from '../characters/snv/poison';
import { noAttack } from '../characters/storyteller/toymaker';
import { angelDawnEvents } from '../selectors/angel';
import { infoKeyFor } from '../characters/tb/oneOfTwo';
import { dayActors, dayIsOver, proposeDayAction, type DayAction } from '../day/actions';
import {
  hasLeft,
  tracksNominations,
  storytellerNominates,
  canBeNominated,
  canNominate,
  canVote,
} from '../day/nominations';
import type { GameEvent, LoggedEvent, StepResult } from '../model/events';
import type { GameState } from '../model/state';
import { startingAlignment, type Alignment, type CharacterId } from '../model/types';
import { chooseCount, chooseOptional, type Answer } from '../night/behaviour';
import { nightContext } from '../night/brief';
import { choiceDecisions, resolveChoice } from '../night/choice';
import {
  nightVisits,
  currentStep,
  stepBehaviour,
  wokeForAbility,
  type NightStep,
} from '../night/plan';
import { applyEvent } from '../reducer';
import { allAnswered, type Answers, type Decision } from '../resolution/decisions';
import { detectWin, duskWin } from '../resolution/wins';
import { alignmentOf, characterOf, seatedPlayers } from '../selectors/players';
import { bluffChoices } from '../setup/preparedBags';
import { randomDeal, shuffle } from '../setup/randomDeal';
import { seatEvents, type SeatSpec } from './builders';

const NAMES = [
  ...['Ann', 'Ben', 'Cat', 'Dan', 'Eve', 'Fin', 'Gus', 'Hal', 'Ivy', 'Jo'],
  ...['Kim', 'Lou', 'Max', 'Nat', 'Oli', 'Pip', 'Quin', 'Ray', 'Sky', 'Tam'],
];

// Any Traveller can join any script: the Apprentice gains an ability from whichever it is.
const travellerIds = TRAVELLERS.map((t) => t.id);

/** Random numbers that come out the same for the same seed, so a game can be played again. */
export function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A whole game played at random, recorded as the app would: random characters, then every night
 * step and plenty of things by day with random choices and Storyteller answers, until someone wins.
 * Nobody would play like this, which is the point: it gets into corners no hand-written test does.
 */
export function randomGame(
  script: Script,
  playerCount: number,
  seed: number,
  extras?: (state: GameState) => GameEvent[],
): LoggedEvent[] {
  const random = seeded(seed);
  const chance = (p: number) => random() < p;
  const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)]!;
  const sample = <T>(items: readonly T[], n: number) => shuffle(items, random).slice(0, n);
  let ids = 0;
  const newId = () => `id-${++ids}`;

  const log: LoggedEvent[] = [];
  let action = 0;
  let state = null as unknown as GameState;
  const record = (...events: GameEvent[]) => {
    if (events.length === 0) return;
    action++;
    for (const event of events) {
      log.push({ seq: log.length + 1, action, at: '2026-10-06T00:00:00.000Z', event });
      state = applyEvent(state, event);
    }
    const move = movedPoison(state);
    if (move) record(...movePoison(state, pick(move.options), newId));
  };
  const everyone = () => seatedPlayers(state).map((p) => p.id);
  const alive = () => seatedPlayers(state).filter((p) => p.alive);
  const answers = (ask: (answers: Answers) => Decision[]): Answers => {
    const given: Record<string, string> = {};
    for (;;) {
      const decisions = ask(given);
      const open = decisions.find((d) => !allAnswered([d], given));
      if (!open) return given;
      given[open.id] = pick(open.options).value;
    }
  };
  /** What they're told: the truth if it has to be, otherwise any answer that's allowed. */
  const told = <T>(answer: Answer<T>, any: readonly T[]): T => {
    const others = answer.options.map((o) => o.value);
    if (answer.truth !== null)
      return others.length > 0 && chance(0.5) ? pick(others) : answer.truth;
    const allowed = [...others, ...any].filter((v) => !answer.avoid?.includes(v));
    return pick(allowed);
  };
  const ofSide = (side: Alignment) =>
    script.characterIds.filter((id) => startingAlignment(getCharacter(id).team) === side);

  // --- Setup ---------------------------------------------------------------------------------
  const deal = randomDeal(script, playerCount, random)!;
  const travellers = chance(0.5) ? sample(travellerIds, chance(0.5) ? 1 : 2) : [];
  const seats = shuffle(
    [
      ...deal.map(({ characterId, believedCharacterId }): [string, string?] => [
        characterId,
        believedCharacterId,
      ]),
      ...travellers.map((id): [string, string?] => [id, pick(['good', 'evil'])]),
    ],
    random,
  );
  if (script.id.startsWith('custom-'))
    record({ type: 'GameCreated', gameId: 'test', scriptId: script.id, customScript: script });
  record(
    ...seatEvents(
      seats.map(([id, extra], i): SeatSpec =>
        extra === undefined ? [NAMES[i]!, id] : [NAMES[i]!, id, extra],
      ),
      script.id,
    ).slice(script.id.startsWith('custom-') ? 1 : 0),
  );
  const good = seatedPlayers(state).filter((p) => alignmentOf(p) === 'good');
  record(
    { type: 'RedHerringSet', playerId: pick(good).id },
    { type: 'TwinChosen', playerId: pick(good).id },
  );
  record({
    type: 'BluffsSet',
    characterIds: sample(
      bluffChoices(
        script,
        deal.map((d) => d.characterId),
      ),
      3,
    ),
  });
  for (const [characterId, team] of [
    ['washerwoman', 'townsfolk'],
    ['librarian', 'outsider'],
    ['investigator', 'minion'],
  ] as const) {
    const right = seatedPlayers(state).filter((p) => characterOf(p)?.team === team);
    const one = right.length > 0 ? pick(right) : null;
    record({
      type: 'StartingInfoSet',
      characterId,
      shownCharacterId: one?.characterId ?? null,
      playerIds: one ? [one.id, pick(everyone().filter((id) => id !== one.id))] : [],
    });
  }

  // --- Nights --------------------------------------------------------------------------------
  const runStep = (step: NightStep, night: number) => {
    const complete = (
      result: StepResult,
      effects: GameEvent[] = [],
      then: GameEvent[] = [],
      skipped = false,
    ) =>
      record(
        ...effects,
        {
          type: 'NightStepCompleted',
          night,
          stepId: step.id,
          result,
          wokePlayerId: wokeForAbility(state, step, night, skipped),
        },
        ...then,
      );
    const actor = state.players[step.actorIds[0] ?? ''];
    const behaviour = step.kind === 'character' ? stepBehaviour(step, night) : undefined;
    // Sometimes a step is skipped.
    if (!behaviour || !actor || chance(0.03)) return complete({ kind: 'done' }, [], [], true);
    const ctx = nightContext(state, night, actor, newId);
    switch (behaviour.kind) {
      case 'choose': {
        if (step.toymaker && (step.toymaker.forced || (step.toymaker.mayPass && chance(0.25)))) {
          const given = answers((a) => noAttack(step, ctx, behaviour, a).decisions);
          const pass = noAttack(step, ctx, behaviour, given);
          return complete(pass.result, pass.effects);
        }
        if (step.asleep) {
          const { asleep } = behaviour;
          if (!asleep) return complete({ kind: 'done' });
          const given = answers((a) => asleep.decisions?.(ctx, a) ?? []);
          return complete({ kind: 'done' }, asleep.resolve(ctx, given).events);
        }
        const count = chooseCount(behaviour, ctx);
        const allowed = everyone().filter(
          (id) =>
            !hasLeft(state, id) &&
            (behaviour.allowSelf || id !== actor.id) &&
            (behaviour.canChoose?.(ctx, id) ?? true),
        );
        if (allowed.length < count || (chooseOptional(behaviour, ctx) && chance(0.4))) {
          return complete({ kind: 'declined' });
        }
        const choices = sample(allowed, count);
        const picked = behaviour.character ? pick(behaviour.character.choices(ctx)) : null;
        const given = answers((a) => choiceDecisions(ctx, behaviour, choices, a, picked));
        const { events, yesNo, character, pair, number } = resolveChoice(
          ctx,
          behaviour,
          choices,
          given,
          picked,
        );
        const result: StepResult = yesNo
          ? { kind: 'yesno', playerIds: choices, value: told(yesNo, [true, false]) }
          : character
            ? {
                kind: 'character',
                playerIds: choices,
                characterId: told(character, script.characterIds),
              }
            : pair
              ? {
                  kind: 'pair',
                  playerIds: choices,
                  characterIds: (['good', 'evil'] as const).map((side) => {
                    const options = ofSide(side).filter((id) => !pair.avoid?.includes(id));
                    return pair.truth && options.includes(pair.truth) ? pair.truth : pick(options);
                  }),
                }
              : number
                ? { kind: 'number', playerIds: choices, value: told(number, [0, 1, 2]) }
                : behaviour.character
                  ? { kind: 'picked', playerIds: choices, characterId: picked }
                  : { kind: 'choice', playerIds: choices };
        const win = detectWin(events.reduce(applyEvent, state));
        return complete(result, events, win ? [{ type: 'GameEnded', ...win }] : []);
      }
      case 'decide': {
        const given = answers((a) => behaviour.decisions(ctx, a));
        const playerIds = Object.values(given).filter((v) => state.players[v]);
        return complete({ kind: 'choice', playerIds }, behaviour.resolve(ctx, given).events);
      }
      case 'gain': {
        const options = behaviour.choices(ctx).filter((c) => !c.disabled);
        if (options.length === 0) return complete({ kind: 'done' });
        const { characterId } = pick(options);
        const given = answers((a) => behaviour.questions(ctx, characterId, a));
        return complete(
          { kind: 'picked', playerIds: [], characterId },
          behaviour.outcome(ctx, characterId, given).events,
        );
      }
      case 'number':
        return complete({ kind: 'number', value: told(behaviour.answer(ctx), [0, 1, 2]) });
      case 'yesno':
        return complete({
          kind: 'yesno',
          playerIds: [],
          value: told(behaviour.answer(ctx), [true, false]),
        });
      case 'players': {
        const truth = behaviour.answer(ctx).truth;
        const shown = truth ? [truth] : [];
        const others = everyone().filter((id) => !shown.includes(id));
        return complete({
          kind: 'players',
          playerIds: [...shown, ...sample(others, behaviour.count - shown.length)],
        });
      }
      case 'fakeDemonInfo':
        return complete({
          kind: 'pair',
          playerIds: sample(
            everyone().filter((id) => id !== actor.id),
            behaviour.minions(ctx),
          ),
          characterIds: sample(ofSide('good'), 3),
        });
      case 'oneOfTwo': {
        const { holderId, team } = behaviour.rules;
        const key = infoKeyFor(actor, holderId);
        // An Apprentice's own info, made up now: setup only made the real one's.
        if (!state.startingInfo[key]) {
          const right = seatedPlayers(state).filter(
            (p) => p.id !== actor.id && characterOf(p)?.team === team,
          );
          const one = right.length > 0 ? pick(right) : null;
          record({
            type: 'StartingInfoSet',
            characterId: holderId,
            playerId: actor.id,
            shownCharacterId: one?.characterId ?? null,
            playerIds: one ? [one.id, pick(everyone().filter((id) => id !== one.id))] : [],
          });
        }
        const info = state.startingInfo[key]!;
        return complete({
          kind: 'oneOfTwo',
          shownCharacterId: info.shownCharacterId,
          playerIds: info.playerIds,
        });
      }
      case 'character': {
        const subject = behaviour.subject(ctx);
        return complete({
          kind: 'character',
          playerIds: subject ? [subject] : [],
          characterId: told(behaviour.answer(ctx), script.characterIds),
        });
      }
      default:
        return complete({ kind: 'done' });
    }
  };
  const runNight = (night: number) => {
    for (;;) {
      const step = currentStep(state, nightVisits(state, script, night), night)!;
      if (step.kind !== 'dawn') runStep(step, night);
      if (state.result) return;
      const win = detectWin(state);
      if (win) return record({ type: 'GameEnded', ...win });
      if (step.kind === 'dawn') return record(...angelDawnEvents(state, night));
    }
  };

  // --- Days ----------------------------------------------------------------------------------
  const doing = (dayAction: DayAction) => {
    const given = answers((a) => proposeDayAction(state, dayAction, a, newId).decisions);
    const { blocked, events, win } = proposeDayAction(state, dayAction, given, newId);
    if (!blocked) record(...events, ...(win ? [{ type: 'GameEnded' as const, ...win }] : []));
  };
  const nominate = (day: number) => {
    const nominators = everyone().filter((id) => canNominate(state, id, day));
    const nominees = everyone().filter((id) => canBeNominated(state, id, day));
    if (nominators.length === 0 || nominees.length === 0) return;
    const nominatorId = pick(nominators);
    const nominationId = newId();
    const cursed =
      !storytellerNominates(state) && dayActors(state).cursed.some((p) => p.id === nominatorId);
    record({ type: 'NominationMade', nominationId, nominatorId, nomineeId: pick(nominees) });
    if (cursed) doing({ kind: 'witch', playerId: nominatorId });
    for (const voterId of sample(everyone(), Math.floor(random() * 5))) {
      const nomination = state.nominations.find((n) => n.id === nominationId)!;
      if (!canVote(state, nomination, voterId)) continue;
      record({ type: 'VoteRecorded', nominationId, voterId, voted: true, fixedRound: true });
    }
    // Sometimes it was a slip.
    if (chance(0.1)) record({ type: 'NominationRemoved', nominationId });
  };
  const runDay = (day: number) => {
    const snv = tracksNominations(state);
    const holder = (id: CharacterId) =>
      alive().find((p) => p.believedCharacterId === id || p.gainedAbility === id);
    const happenings: Array<[odds: number, () => void]> = [
      [
        0.7,
        () => {
          const { slayers } = dayActors(state);
          const slayer = slayers.length > 1 ? pick(slayers) : slayers[0];
          if (slayer) doing({ kind: 'slayer', slayerId: slayer.id, targetId: pick(everyone()) });
        },
      ],
      [
        0.7,
        () => {
          const { virgins } = dayActors(state);
          const virgin = virgins.length > 1 ? pick(virgins) : virgins[0];
          if (virgin) doing({ kind: 'virgin', virginId: virgin.id, nominatorId: pick(alive()).id });
        },
      ],
      [
        0.4,
        () => {
          const { gunslinger } = dayActors(state);
          if (!gunslinger) return;
          doing({ kind: 'gunslinger', gunslingerId: gunslinger.id, targetId: pick(alive()).id });
        },
      ],
      [
        0.2,
        () => {
          const { travellers: exilable } = dayActors(state);
          if (exilable.length > 0) doing({ kind: 'exile', playerId: pick(exilable).id });
        },
      ],
      [
        0.9,
        () => {
          const { klutz } = dayActors(state);
          if (klutz) doing({ kind: 'klutz', klutzId: klutz.id, chosenId: pick(alive()).id });
        },
      ],
      [
        0.9,
        () => {
          const { moonchild } = dayActors(state);
          if (!moonchild) return;
          doing({ kind: 'moonchild', moonchildId: moonchild.id, chosenId: pick(alive()).id });
        },
      ],
      [0.03, () => doing({ kind: 'death', playerId: pick(alive()).id })],
      [0.04, () => doing({ kind: 'leave', playerId: pick(alive()).id })],
      [
        0.7,
        () =>
          record({
            type: 'DayFlagSet',
            flag: 'gossipTrue',
            value: holder('gossip') !== undefined && chance(0.6),
          }),
      ],
      [
        0.7,
        () => {
          const savant = holder('savant');
          if (!savant) return;
          record({
            type: 'SavantTold',
            savantId: savant.id,
            statements: [`${pick(alive()).name} is good`, 'There are 2 Outsiders in play'],
            truths: [true, false],
          });
        },
      ],
      [
        0.7,
        () => {
          const juggler = holder('juggler');
          if (!juggler) return;
          const guesses = sample(everyone(), 3).map((playerId) => ({
            playerId,
            characterId: chance(0.4)
              ? state.players[playerId]!.characterId!
              : pick(script.characterIds),
          }));
          // Every guess is saved as it's tapped.
          guesses.forEach((_, i) =>
            record({
              type: 'JugglerGuessed',
              jugglerId: juggler.id,
              guesses: guesses.slice(0, i + 1),
            }),
          );
        },
      ],
      [
        0.08,
        () => {
          const free = travellerIds.filter(
            (id) => !seatedPlayers(state).some((p) => p.characterId === id),
          );
          const name = NAMES[Object.keys(state.players).length];
          if (free.length === 0 || !name) return;
          const playerId = name.toLowerCase();
          record(
            { type: 'PlayerSeated', playerId, name, seatIndex: 0 },
            { type: 'CharacterAssigned', playerId, characterId: pick(free) },
            { type: 'TravellerAlignmentSet', playerId, alignment: pick(['good', 'evil'] as const) },
          );
        },
      ],
      ...Array.from({ length: snv ? 3 : 0 }, (): [number, () => void] => [
        0.6,
        () => nominate(day),
      ]),
    ];
    for (const [odds, happen] of shuffle(happenings, random)) {
      if (state.result || dayIsOver(state)) break;
      if (chance(odds)) happen();
    }
    if (!state.result && !dayIsOver(state) && chance(0.8)) {
      const targets = seatedPlayers(state).filter(
        (p) => characterOf(p)?.team !== 'traveller' && (p.alive || chance(0.2)),
      );
      doing({ kind: 'execute', playerId: pick(targets).id });
    }
  };

  if (extras) record(...extras(state));

  // --- The game ------------------------------------------------------------------------------
  for (let n = 1; ; n++) {
    record({ type: 'NightStarted', night: n });
    runNight(n);
    if (state.result) return log;
    runDay(n);
    if (state.result) return log;
    const win = detectWin(state) ?? duskWin(state, n);
    if (win) {
      record({ type: 'GameEnded', ...win });
      return log;
    }
  }
}
