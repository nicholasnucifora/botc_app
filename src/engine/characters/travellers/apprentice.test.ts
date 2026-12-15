import { describe, expect, it } from 'vitest';
import { getCharacter } from '../../../data/characters';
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
import { nightContext, stepHighlights } from '../../night/brief';
import { resolveChoice } from '../../night/choice';
import { masterNightOrder } from '../../night/nightOrder';
import { buildNightPlan, currentStep, stepBehaviour, type NightStep } from '../../night/plan';
import { resolveDemonKill } from '../../resolution/demonKill';
import type { Answers } from '../../resolution/decisions';
import { validateSetup } from '../../setup/validate';
import { apply, buildGame, until, type SeatSpec } from '../../testing/builders';
import { wokeTonight } from '../bmr/woke';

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

  it('can’t be given the Evil Twin while there are Twins already', () => {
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
    expect(choices(twins).eviltwin).toBe('disabled');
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
        ...proposeDayAction(state, { kind: 'exile', playerId: 'ann' }, {}, newId).events,
      );

    const fool = exile(day1('fool'));
    expect(fool.players.ann!.alive).toBe(true);
    // Used up: the next exile kills them.
    expect(exile(fool).players.ann!.alive).toBe(false);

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

  it('with the Snake Charmer’s ability: the Demon they choose becomes the Apprentice, with it', () => {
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
    const outcome = resolveChoice(ctx, behaviour, ['ben'], {}, null);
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
});
