import { describe, expect, it } from 'vitest';
import { CHARACTERS, getCharacter } from '../../../data/characters';
import {
  BAD_MOON_RISING,
  SECTS_AND_VIOLETS,
  TROUBLE_BREWING,
  getScript,
  type Script,
} from '../../../data/scripts';
import { proposeDayAction } from '../../day/actions';
import type { GameEvent, StepResult } from '../../model/events';
import type { GameState } from '../../model/state';
import { chooseCount, chooseOptional } from '../../night/behaviour';
import { nightContext, officialReminder, stepHighlights } from '../../night/brief';
import { resolveChoice } from '../../night/choice';
import { masterNightOrder } from '../../night/nightOrder';
import { buildNightPlan, currentStep, stepBehaviour, type NightStep } from '../../night/plan';
import { resolveDemonKill } from '../../resolution/demonKill';
import { allAnswered, type Answers, type Decision } from '../../resolution/decisions';
import { seatedPlayers } from '../../selectors/players';
import { validateSetup } from '../../setup/validate';
import { apply, buildGame, until, type SeatSpec } from '../../testing/builders';
import { wokeTonight } from '../bmr/woke';
import { characterModule } from '../registry';
import { infoKeyFor, suggestOneOfTwo } from '../tb/oneOfTwo';

let ids = 0;
const newId = () => `r${++ids}`;

const scriptOf = (state: GameState): Script => getScript(state.scriptId);
const tonight = (state: GameState) => (state.phase.kind === 'night' ? state.phase.night : 0);
const plan = (state: GameState) => buildNightPlan(state, scriptOf(state), tonight(state));
const ids_ = (steps: readonly NightStep[]) => steps.map((s) => s.id);

/** A game at the start of night 1 (or `extra` events later). */
function game(
  seats: SeatSpec[],
  script: Script,
  extra: GameEvent[] = until({ kind: 'night', night: 1 }),
) {
  return buildGame(seats, extra, script.id);
}

function complete(state: GameState, stepId: string, result: StepResult = { kind: 'done' }) {
  return apply(state, { type: 'NightStepCompleted', night: tonight(state), stepId, result });
}

/** Runs tonight's steps up to (not including) this one, as if each was skipped. */
function upTo(state: GameState, stepId: string): GameState {
  for (;;) {
    const step = currentStep(state, plan(state), tonight(state))!;
    if (step.id === stepId || step.kind === 'dawn') return state;
    state = complete(state, step.id);
  }
}

/** The Apprentice's step: the Storyteller gives them this ability, and they're shown it. */
function give(state: GameState, characterId: string, answers: Answers = {}): GameState {
  state = upTo(state, 'apprentice');
  const step = plan(state).find((s) => s.id === 'apprentice')!;
  const behaviour = stepBehaviour(step, tonight(state));
  if (behaviour?.kind !== 'gain') throw new Error(`apprentice step is ${behaviour?.kind}`);
  const ctx = nightContext(state, tonight(state), state.players[step.actorIds[0]!]!, newId);
  const outcome = behaviour.outcome(ctx, characterId, answers);
  return apply(state, ...outcome.events, {
    type: 'NightStepCompleted',
    night: tonight(state),
    stepId: 'apprentice',
    result: { kind: 'picked', playerIds: [], characterId },
  });
}

function choices(state: GameState) {
  const step = plan(state).find((s) => s.id === 'apprentice')!;
  const behaviour = stepBehaviour(step, tonight(state));
  if (behaviour?.kind !== 'gain') throw new Error('not a gain step');
  const ctx = nightContext(state, tonight(state), state.players[step.actorIds[0]!]!, newId);
  return Object.fromEntries(
    behaviour.choices(ctx).map((c) => [c.characterId, c.disabled ? 'disabled' : (c.note ?? '')]),
  );
}

const TB: SeatSpec[] = [
  ['Ann', 'apprentice', 'good'],
  ['Ben', 'imp'],
  ['Cat', 'drunk', 'monk'],
  ['Dan', 'washerwoman'],
  ['Eve', 'spy'],
  ['Fin', 'chef'],
  ['Gus', 'empath'],
];

describe('the Apprentice', () => {
  it('is given an ability from tokens: a Townsfolk’s if good, a Minion’s if evil, with what matters about each', () => {
    const state = game(TB, TROUBLE_BREWING, [
      { type: 'BluffsSet', characterIds: ['mayor', 'slayer', 'soldier'] },
      ...until({ kind: 'night', night: 1 }),
    ]);
    expect(choices(state)).toEqual({
      washerwoman: 'In play',
      librarian: '',
      investigator: '',
      chef: 'In play',
      empath: 'In play',
      fortuneteller: '',
      undertaker: '',
      monk: 'Drunk thinks',
      ravenkeeper: '',
      virgin: 'Does nothing',
      slayer: 'Bluff',
      soldier: 'Bluff',
      mayor: 'Bluff',
    });

    const evil = game([['Ann', 'apprentice', 'evil'], ...TB.slice(1)], TROUBLE_BREWING);
    expect(choices(evil)).toEqual({
      poisoner: '',
      spy: 'In play',
      scarletwoman: '',
      baron: 'Does nothing',
    });
  });

  it('can gain a separate Evil Twin ability with another pair in play', () => {
    const seats: SeatSpec[] = [
      ['Ann', 'apprentice', 'evil'],
      ['Ben', 'vortox'],
      ['Cat', 'eviltwin'],
      ['Dan', 'clockmaker'],
      ['Eve', 'dreamer'],
    ];
    expect(choices(game(seats, SECTS_AND_VIOLETS)).eviltwin).toBe('In play');
    const twins = game(seats, SECTS_AND_VIOLETS, [
      { type: 'TwinChosen', playerId: 'dan' },
      ...until({ kind: 'night', night: 1 }),
    ]);
    expect(choices(twins).eviltwin).toBe('In play');
  });

  describe.each([
    ['Trouble Brewing', TROUBLE_BREWING],
    ['Bad Moon Rising', BAD_MOON_RISING],
    ['Sects & Violets', SECTS_AND_VIOLETS],
  ])('on %s', (_, script) => {
    const demon = script.characterIds.find((id) => getCharacter(id).team === 'demon')!;
    const ofTeam = (team: string) =>
      script.characterIds.filter((id) => getCharacter(id).team === team);

    it.each([...ofTeam('townsfolk'), ...ofTeam('minion')].map((id) => [getCharacter(id).name, id]))(
      'with the %s’s ability: told it at their own step, then uses it in its place',
      (_, id) => {
        const side = getCharacter(id).team === 'minion' ? 'evil' : 'good';
        const others = ofTeam('townsfolk').filter((t) => t !== id);
        let state = game(
          [
            ['Ann', 'apprentice', side],
            ['Ben', demon],
            ['Cat', others[0]!],
            ['Dan', others[1]!],
            ['Eve', others[2]!],
            ['Fin', others[3]!],
          ],
          script,
        );
        const before = plan(state);
        expect(before.find((s) => s.id === 'apprentice')?.actorIds).toEqual(['ann']);
        // A twin and a red herring are asked for when they're needed.
        state = give(state, id, { twin: 'cat', redherring: 'cat' });
        expect(state.players.ann!.gainedAbility).toBe(id);

        const after = plan(state);
        const own = ids_(after).indexOf('apprentice');
        const gained = ids_(after).indexOf(`${id}-apprentice`);
        // Nothing more to tell them: they were shown it at their own step.
        expect(ids_(after).some((s) => s.startsWith('apprentice-'))).toBe(false);
        // Steps done so far stay where they were.
        expect(ids_(after).slice(0, own + 1)).toEqual(ids_(before).slice(0, own + 1));
        const actsTonight = masterNightOrder('first', script).includes(id);
        if (actsTonight && id !== 'philosopher' && id !== 'eviltwin') {
          expect(gained, `${id} acts tonight`).toBeGreaterThan(own);
          // In the gained character's own place in the night order.
          const order = masterNightOrder('first', script);
          const at = (s: NightStep) => order.indexOf(s.id.replace(/-apprentice$/, ''));
          const placed = after.filter((s) => s.kind === 'character' && at(s) >= 0);
          expect(placed.map(at)).toEqual([...placed.map(at)].sort((a, b) => a - b));
        }
      },
    );
  });

  it('has their own Washerwoman info, kept apart from the real Washerwoman’s', () => {
    let state = give(game(TB, TROUBLE_BREWING), 'washerwoman');
    state = apply(
      state,
      // The real Washerwoman's: Fin or Gus is the Chef.
      {
        type: 'StartingInfoSet',
        characterId: 'washerwoman',
        shownCharacterId: 'chef',
        playerIds: ['fin', 'gus'],
      },
      // The Apprentice's: wrong (neither is the Empath), so the app says so.
      {
        type: 'StartingInfoSet',
        characterId: 'washerwoman',
        playerId: 'ann',
        shownCharacterId: 'empath',
        playerIds: ['ben', 'fin'],
      },
    );
    expect(Object.keys(state.startingInfo).sort()).toEqual(['washerwoman', 'washerwoman@ann']);
    const issues = validateSetup(state, TROUBLE_BREWING).filter((i) => i.severity === 'error');
    expect(issues.map((i) => i.topic)).toEqual(['washerwoman@ann']);

    const step = plan(state).find((s) => s.id === 'washerwoman-apprentice')!;
    expect(stepBehaviour(step, 1)?.kind).toBe('oneOfTwo');
    expect(stepHighlights(state, step, 1, newId).map((h) => h.playerId)).toEqual(['ben', 'fin']);
  });

  it('who joins later wakes straight after dusk, and a first-night ability works then', () => {
    const join: GameEvent[] = [
      { type: 'PlayerSeated', playerId: 'ann', name: 'Ann', seatIndex: 0 },
      { type: 'CharacterAssigned', playerId: 'ann', characterId: 'apprentice' },
      { type: 'TravellerAlignmentSet', playerId: 'ann', alignment: 'good' },
    ];
    const later = (script: Script, seats: SeatSpec[], id: string) => {
      let state = game(seats, script, until({ kind: 'day', day: 1 }));
      state = apply(state, ...join, { type: 'NightStarted', night: 2 });
      expect(ids_(plan(state)).slice(0, 2)).toEqual(['dusk', 'apprentice']);
      state = give(state, id);
      const steps = plan(state);
      const gained = steps.find((s) => s.id === `${id}-apprentice`)!;
      expect(ids_(steps).indexOf(gained.id)).toBeGreaterThan(ids_(steps).indexOf('apprentice'));
      return { state, steps, gained };
    };

    // The Washerwoman has no place on other nights: straight after they're given it.
    const tb = later(TROUBLE_BREWING, TB.slice(1), 'washerwoman');
    expect(ids_(tb.steps).slice(0, 3)).toEqual(['dusk', 'apprentice', 'washerwoman-apprentice']);
    expect(stepBehaviour(tb.gained, 2)?.kind).toBe('oneOfTwo');

    const bmr = later(
      BAD_MOON_RISING,
      [
        ['Ben', 'zombuul'],
        ['Cat', 'chambermaid'],
        ['Dan', 'sailor'],
        ['Eve', 'godfather'],
        ['Fin', 'gossip'],
      ],
      'grandmother',
    );
    // Their first night with it: they learn their grandchild, as on night 1.
    expect(bmr.gained.first).toBe(true);
    expect(stepBehaviour(bmr.gained, 2)?.kind).toBe('players');
    // And the night after, it's gone.
    const next = apply(
      bmr.state,
      { type: 'DawnReached', night: 2 },
      { type: 'NightStarted', night: 3 },
    );
    expect(ids_(plan(next))).not.toContain('grandmother-apprentice');
  });

  it('with a protecting ability, is protected: the Soldier, the Monk, the Mayor', () => {
    const night2 = (state: GameState) =>
      apply(
        upTo(state, 'dawn'),
        { type: 'DawnReached', night: 1 },
        { type: 'NightStarted', night: 2 },
      );

    const soldier = night2(give(game(TB, TROUBLE_BREWING), 'soldier'));
    const attack = resolveDemonKill(soldier, 'ben', 'ann', {}, newId);
    expect(attack.events.some((e) => e.type === 'PlayerDied')).toBe(false);
    expect(attack.lines.map((l) => l.text).join(' ')).toContain("has the Soldier's ability");

    let monk = night2(give(game(TB, TROUBLE_BREWING), 'monk'));
    const step = plan(monk).find((s) => s.id === 'monk-apprentice')!;
    const behaviour = stepBehaviour(step, 2);
    if (behaviour?.kind !== 'choose') throw new Error('monk');
    const ctx = nightContext(monk, 2, monk.players.ann!, newId);
    monk = apply(monk, ...resolveChoice(ctx, behaviour, ['fin'], {}, null).events);
    expect(resolveDemonKill(monk, 'ben', 'fin', {}, newId).events).toEqual([]);

    const mayor = night2(give(game(TB, TROUBLE_BREWING), 'mayor'));
    expect(resolveDemonKill(mayor, 'ben', 'ann', {}, newId).decisions.map((d) => d.id)).toContain(
      'mayor',
    );
  });

  it('with the Fool’s or the Sailor’s ability, survives being exiled', () => {
    const seats: SeatSpec[] = [
      ['Ann', 'apprentice', 'good'],
      ['Ben', 'zombuul'],
      ['Cat', 'chambermaid'],
      ['Dan', 'gambler'],
      ['Eve', 'godfather'],
      ['Fin', 'gossip'],
    ];
    const day1 = (id: string) =>
      apply(upTo(give(game(seats, BAD_MOON_RISING), id), 'dawn'), {
        type: 'DawnReached',
        night: 1,
      });
    const exile = (state: GameState) =>
      apply(
        state,
        ...proposeDayAction(state, { kind: 'exile', playerId: 'ann' }, { support: 'yes' }, newId)
          .events,
      );

    const fool = exile(day1('fool'));
    expect(fool.players.ann!.alive).toBe(true);
    // Used up: the next exile kills them.
    expect(exile(fool).players.ann!.alive).toBe(true);
    expect(
      exile(apply(fool, { type: 'NightStarted', night: 2 }, { type: 'DawnReached', night: 2 }))
        .players.ann!.alive,
    ).toBe(false);

    const sailor = exile(day1('sailor'));
    expect(sailor.players.ann!.alive).toBe(true);
    // Being exiled isn't being executed: the Devil's Advocate wouldn't help, and nobody's executed.
    expect(sailor.executions).toEqual([]);
  });

  it('with a Townsfolk’s ability, gets false info while the Vortox lives', () => {
    const state = give(
      game(
        [
          ['Ann', 'apprentice', 'good'],
          ['Ben', 'vortox'],
          ['Cat', 'clockmaker'],
          ['Dan', 'dreamer'],
          ['Eve', 'witch'],
        ],
        SECTS_AND_VIOLETS,
      ),
      'seamstress',
    );
    expect(nightContext(state, 1, state.players.ann!, newId).falseInfo).toBe(true);
  });

  it('when an experimental Snake Charmer swap is allowed the Demon gains the Apprentice’s ability', () => {
    let state = give(
      game(
        [
          ['Ann', 'apprentice', 'good'],
          ['Ben', 'nodashii'],
          ['Cat', 'clockmaker'],
          ['Dan', 'dreamer'],
          ['Eve', 'witch'],
        ],
        SECTS_AND_VIOLETS,
      ),
      'snakecharmer',
    );
    state = upTo(state, 'snakecharmer-apprentice');
    const step = plan(state).find((s) => s.id === 'snakecharmer-apprentice')!;
    const behaviour = stepBehaviour(step, 1);
    if (behaviour?.kind !== 'choose') throw new Error('snake charmer');
    const ctx = nightContext(state, 1, state.players.ann!, newId);
    const outcome = resolveChoice(ctx, behaviour, ['ben'], { travellerChange: 'allow' }, null);
    state = apply(state, ...outcome.events);
    expect(state.players.ann!.characterId).toBe('nodashii');
    expect(state.players.ben).toMatchObject({
      characterId: 'apprentice',
      travellerAlignment: 'good',
      gainedAbility: 'snakecharmer',
    });
    expect(outcome.summary).toContain("Apprentice with the Snake Charmer's ability");
  });

  it('who woke to be given an ability counts for the Chambermaid; the Barista’s step doesn’t', () => {
    let state = game(
      [
        ['Ann', 'apprentice', 'good'],
        ['Ben', 'zombuul'],
        ['Cat', 'chambermaid'],
        ['Dan', 'barista', 'good'],
        ['Eve', 'godfather'],
        ['Fin', 'gossip'],
      ],
      BAD_MOON_RISING,
    );
    state = give(state, 'sailor');
    state = complete(state, 'barista', { kind: 'choice', playerIds: ['cat'] });
    expect([...wokeTonight(state, 1)]).toEqual(['ann']);
  });

  it('in a game saved before: an ability given at their step is still told straight after it', () => {
    let state = upTo(game(TB, TROUBLE_BREWING), 'apprentice');
    state = apply(
      state,
      { type: 'AbilityGained', playerId: 'ann', characterId: 'chef', cause: 'apprentice' },
      {
        type: 'NightStepCompleted',
        night: 1,
        stepId: 'apprentice',
        result: { kind: 'choice', playerIds: [] },
      },
    );
    const steps = ids_(plan(state));
    expect(steps[steps.indexOf('apprentice') + 1]).toBe('apprentice-told');
    expect(steps.indexOf('chef-apprentice')).toBeGreaterThan(steps.indexOf('apprentice-told'));
  });

  it('with an ability the app doesn’t run itself, wakes when that character would, with its reminder', () => {
    // As on a custom script: the app has no rules for the Noble or the Balloonist yet, so their
    // steps show the official reminder, for the Storyteller to run by hand.
    const night2 = (state: GameState) =>
      apply(
        upTo(state, 'dawn'),
        { type: 'DawnReached', night: 1 },
        { type: 'NightStarted', night: 2 },
      );
    const step = (state: GameState, id: string) =>
      plan(state).find((s) => s.id === `${id}-apprentice`);

    // The Noble's only on the first night; the Balloonist's every night.
    const noble = give(game(TB, TROUBLE_BREWING), 'noble');
    expect(stepBehaviour(step(noble, 'noble')!, 1)).toBeUndefined();
    expect(officialReminder(step(noble, 'noble')!, 1)).toBe(
      getCharacter('noble').firstNightReminder,
    );
    expect(step(night2(noble), 'noble')).toBeUndefined();

    const balloonist = night2(give(game(TB, TROUBLE_BREWING), 'balloonist'));
    expect(officialReminder(step(balloonist, 'balloonist')!, 2)).toBe(
      getCharacter('balloonist').otherNightReminder,
    );

    // Joining later, on night 2, is their first night with it: the Noble's works as on night 1.
    // The Monk's has nothing different then: its usual reminder.
    const joins = (id: string) =>
      give(
        apply(
          game(TB.slice(1), TROUBLE_BREWING, until({ kind: 'day', day: 1 })),
          { type: 'PlayerSeated', playerId: 'ann', name: 'Ann', seatIndex: 0 },
          { type: 'CharacterAssigned', playerId: 'ann', characterId: 'apprentice' },
          { type: 'TravellerAlignmentSet', playerId: 'ann', alignment: 'good' },
          { type: 'NightStarted', night: 2 },
        ),
        id,
      );
    const lateNoble = step(joins('noble'), 'noble')!;
    expect(lateNoble.first).toBe(true);
    expect(officialReminder(lateNoble, 2)).toBe(getCharacter('noble').firstNightReminder);
    const lateMonk = step(joins('monk'), 'monk')!;
    expect(lateMonk.first).toBe(true);
    expect(officialReminder(lateMonk, 2)).toBe(getCharacter('monk').otherNightReminder);
  });
});

/**
 * Whatever ability the Apprentice is given, each of their steps can be filled in as its screen
 * needs: never greyed out with nothing to pick, and a sober Apprentice's true info is accepted.
 * It goes by each character's own rules, not by script, so it holds for any script.
 */
describe('every ability the Apprentice can be given can be used', () => {
  // Plain ones to make up a game with: a Minion and an Outsider whatever the script.
  const MINIONS = ['poisoner', 'witch', 'assassin', 'scarletwoman', 'baron', 'godfather'];
  const OUTSIDERS = ['saint', 'butler', 'sweetheart', 'klutz', 'tinker', 'moonchild'];

  /** Picks the first answer to each question in turn, as they come. */
  function answerAll(questions: (answers: Answers) => Decision[]): Answers | string {
    let answers: Answers = {};
    for (let i = 0; i < 10; i++) {
      const open = questions(answers).find((d) => !allAnswered([d], answers));
      if (!open) return answers;
      if (open.options.length === 0) return `"${open.question}" has nothing to pick`;
      answers = { ...answers, [open.id]: open.options[0]!.value };
    }
    return 'the questions never end';
  }

  /** What would stop the Storyteller filling in this step, if anything (as its screen checks). */
  function problem(state: GameState, step: NightStep, night: number): string | null {
    const behaviour = stepBehaviour(step, night);
    // One the app doesn't run itself: the official reminder says what to do.
    if (!behaviour) return officialReminder(step, night) ? null : 'no reminder to go by';
    const actor = state.players[step.actorIds[0]!]!;
    const ctx = nightContext(state, night, actor, newId);
    const players = seatedPlayers(state);
    switch (behaviour.kind) {
      case 'choose': {
        const count = chooseCount(behaviour, ctx);
        const choosable = players.filter(
          (p) =>
            (behaviour.allowSelf || p.id !== actor.id) &&
            (behaviour.canChoose?.(ctx, p.id) ?? true),
        );
        if (choosable.length < count) {
          return chooseOptional(behaviour, ctx)
            ? null
            : `only ${choosable.length} of ${count} players can be chosen`;
        }
        const characterId = behaviour.character
          ? (behaviour.character.choices(ctx)[0] ?? null)
          : null;
        if (behaviour.character && characterId === null) return 'no character to choose';
        const choices = choosable.slice(0, count).map((p) => p.id);
        const answers = answerAll((a) => behaviour.decisions?.(ctx, choices, a, characterId) ?? []);
        if (typeof answers === 'string') return answers;
        behaviour.resolve(ctx, choices, answers, characterId);
        return null;
      }
      case 'number': {
        const min = behaviour.min ?? 0;
        const max = behaviour.max(ctx);
        if (max < min) return `no number to give (${min} to ${max})`;
        const { truth } = behaviour.answer(ctx);
        if (truth !== null && (truth < min || truth > max)) {
          return `the true number, ${truth}, isn't offered`;
        }
        return null;
      }
      case 'yesno':
        behaviour.answer(ctx);
        return null;
      case 'players': {
        behaviour.answer(ctx);
        const pickable = players.filter((p) => behaviour.canPick?.(ctx, p.id) ?? true);
        return pickable.length < behaviour.count
          ? `only ${pickable.length} players can be pointed out`
          : null;
      }
      case 'oneOfTwo': {
        if (!ctx.sober) return null;
        // "Suggest true info", then the check that greys out "Show them their info".
        const info = suggestOneOfTwo(state, behaviour.rules, actor);
        if (!info) return 'no true info to suggest';
        const key = infoKeyFor(actor, behaviour.rules.holderId);
        const after = apply(state, {
          type: 'StartingInfoSet',
          characterId: behaviour.rules.holderId,
          ...(actor.gainedAbility === behaviour.rules.holderId && { playerId: actor.id }),
          ...info,
        });
        const errors = validateSetup(after, scriptOf(after)).filter(
          (i) => i.topic === key && i.severity === 'error',
        );
        return errors.length > 0 ? errors.map((e) => e.message).join(' ') : null;
      }
      case 'character':
        behaviour.subject(ctx);
        behaviour.answer(ctx);
        return null;
      case 'show':
        behaviour.card(ctx);
        return null;
      case 'decide': {
        const answers = answerAll((a) => behaviour.decisions(ctx, a));
        if (typeof answers === 'string') return answers;
        behaviour.resolve(ctx, answers);
        return null;
      }
      default:
        return null;
    }
  }

  /**
   * Checks each of Ann's (the Apprentice's) steps tonight, doing the rest, up to dawn. Notes the
   * steps she woke for in `woke`.
   */
  function checkNight(state: GameState, problems: string[], woke: string[] = []): GameState {
    const night = tonight(state);
    for (;;) {
      const step = currentStep(state, plan(state), night)!;
      if (step.kind === 'dawn') return state;
      if (step.actorIds.includes('ann')) {
        woke.push(`${night}: ${step.id}`);
        const found = problem(state, step, night);
        if (found) problems.push(`night ${night}, ${step.id}: ${found}`);
      }
      state = complete(state, step.id);
    }
  }

  describe.each([
    ['Trouble Brewing', TROUBLE_BREWING],
    ['Bad Moon Rising', BAD_MOON_RISING],
    ['Sects & Violets', SECTS_AND_VIOLETS],
  ])('on %s', (_, script) => {
    const ofTeam = (team: string) =>
      script.characterIds.filter((id) => getCharacter(id).team === team);
    const onScript = (ids: string[]) => ids.filter((id) => script.characterIds.includes(id));

    it.each([...ofTeam('townsfolk'), ...ofTeam('minion')].map((id) => [getCharacter(id).name, id]))(
      'the %s’s: on the night they’re given it, and the next',
      (_, id) => {
        const side = getCharacter(id).team === 'minion' ? 'evil' : 'good';
        const townsfolk = ofTeam('townsfolk').filter((t) => t !== id);
        let state = game(
          [
            ['Ann', 'apprentice', side],
            ['Ben', ofTeam('demon')[0]!],
            ['Cat', onScript(MINIONS).find((m) => m !== id)!],
            ['Dan', onScript(OUTSIDERS)[0]!],
            ['Eve', townsfolk[0]!],
            ['Fin', townsfolk[1]!],
            ['Gus', townsfolk[2]!],
          ],
          script,
        );
        state = give(state, id, { twin: 'eve', redherring: 'eve' });
        const problems: string[] = [];
        state = checkNight(state, problems);
        state = apply(state, { type: 'DawnReached', night: 1 }, { type: 'NightStarted', night: 2 });
        checkNight(state, problems);
        expect(problems).toEqual([]);
      },
    );
  });

  // Every other Townsfolk and Minion, as on a custom script. Most aren't run by the app yet: they
  // wake whenever that character would, and the official reminder says what to do.
  const onScripts = [TROUBLE_BREWING, BAD_MOON_RISING, SECTS_AND_VIOLETS].flatMap(
    (s) => s.characterIds,
  );
  const others = CHARACTERS.filter(
    (c) => (c.team === 'townsfolk' || c.team === 'minion') && !onScripts.includes(c.id),
  );
  it.each(others.map((c) => [c.name, c.id]))('the %s’s, from another script', (_, id) => {
    const side = getCharacter(id).team === 'minion' ? 'evil' : 'good';
    let state = give(game([['Ann', 'apprentice', side], ...TB.slice(1)], TROUBLE_BREWING), id);
    const problems: string[] = [];
    const woke: string[] = [];
    state = checkNight(state, problems, woke);
    state = apply(state, { type: 'DawnReached', night: 1 }, { type: 'NightStarted', night: 2 });
    checkNight(state, problems, woke);
    expect(problems).toEqual([]);
    if (Object.keys(characterModule(id)).length === 1) {
      const wakes = (n: number) => masterNightOrder(n === 1 ? 'first' : 'other').includes(id);
      expect(woke.filter((w) => w.endsWith(`${id}-apprentice`))).toEqual(
        [1, 2].filter(wakes).map((n) => `${n}: ${id}-apprentice`),
      );
    }
  });
});
