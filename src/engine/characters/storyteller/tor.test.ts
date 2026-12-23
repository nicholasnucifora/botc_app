import { expect, it } from 'vitest';
import {
  BAD_MOON_RISING as bmr,
  SECTS_AND_VIOLETS as snv,
  TROUBLE_BREWING as tb,
} from '../../../data/scripts';
import type { GameEvent } from '../../model/events';
import { buildNightPlan, currentStep } from '../../night/plan';
import {
  canCarryOn,
  handOutDraw,
  readyForHandout,
  rerollsLeft,
  shownTo,
} from '../../setup/handout';
import { apply, buildGame, until, type SeatSpec } from '../../testing/builders';
import { proposeLeave } from '../../resolution/leave';
import { deathAftermath } from '../../resolution/death';
import { resolveDemonKill } from '../../resolution/demonKill';
import { resolveChoice } from '../../night/choice';
import { characterModule } from '../registry';
import { game, ctx, newId, choose, die, done } from '../../testing/snv';
import type { GameState } from '../../model/state';
import { pendingHindu } from './hindu';
import { immediateTorDeath } from './tor';

const seats: SeatSpec[] = [
  ['Josh', 'washerwoman'],
  ['Dom', 'poisoner'],
  ['Lenny', 'undertaker'],
  ['Sarah', 'monk'],
  ['Eve', 'imp'],
];
const tor: GameEvent = { type: 'StorytellerCharacterAdded', characterId: 'tor' };
const death: GameEvent = { type: 'PlayerDied', playerId: 'josh', cause: 'demon' };
const day = until({ kind: 'day', day: 1 });
const night = until({ kind: 'night', night: 2 });

it.each([tb, snv, bmr])(
  'Tor disables new and resumed deals on $id, including Gardener',
  (script) => {
    const normal = buildGame(seats, [], script.id);
    expect(readyForHandout(normal, [])).toBe(true);
    expect(shownTo(normal, 0)?.characterId).toBe('washerwoman');
    for (const state of [
      apply(normal, tor),
      apply(normal, tor, { ...tor, characterId: 'gardener' }),
    ]) {
      expect(readyForHandout(state, [])).toBe(false);
      expect(shownTo(state, 0)).toBeNull();
      expect(handOutDraw(state, 0, () => 0.8)).toEqual([]);
      expect(canCarryOn(state, 0, {})).toBe(false);
      expect(rerollsLeft(state, 'dom', [])).toBe(0);
    }
  },
);

it('skips all introductions, including a Lunatic and evil Traveller, and changes stay secret', () => {
  const state = buildGame(
    [...seats, ['May', 'lunatic'], ['Bea', 'beggar', 'evil']],
    [tor, { ...tor, characterId: 'toymaker' }, { type: 'NightStarted', night: 1 }],
    bmr.id,
  );
  expect(
    buildNightPlan(state, bmr, 1).filter((s) =>
      ['minioninfo', 'demoninfo', 'travellerinfo', 'lunatic'].includes(s.id),
    ),
  ).toEqual([]);
  const swap: GameEvent = {
    type: 'CharacterChanged',
    playerId: 'dom',
    characterId: 'imp',
    cause: 'scarletwoman',
  };
  const changed = buildGame(seats, [
    tor,
    ...day,
    swap,
    { type: 'NightStarted', night: 2 },
    { ...swap, playerId: 'josh', characterId: 'chef', cause: 'pithag' },
  ]);
  expect(buildNightPlan(changed, tb, 2).some((s) => s.kind === 'youare')).toBe(false);
  expect(buildNightPlan(changed, tb, 2).some((s) => s.tor)).toBe(false);
});

it('keeps each Twin off their own card', () => {
  const state = buildGame(
    [
      ['A', 'eviltwin'],
      ['B', 'artist'],
      ['C', 'vortox'],
    ],
    [tor, { type: 'TwinChosen', playerId: 'b' }, { type: 'NightStarted', night: 1 }],
    snv.id,
  );
  const cards = buildNightPlan(state, snv, 1).filter((s) => s.characterId === 'eviltwin');
  expect(cards.map((s) => [s.actorIds, s.otherTwin])).toEqual([
    [['a'], { playerId: 'b', characterId: 'artist' }],
    [['b'], { playerId: 'a', characterId: 'eviltwin' }],
  ]);
});

it('gives the true character and alignment at the moment of death, through poison and changes', () => {
  const state = buildGame(
    [['Josh', 'drunk', 'washerwoman'], ...seats.slice(1)],
    [
      tor,
      ...day,
      { type: 'AlignmentChanged', playerId: 'josh', alignment: 'evil', cause: 'goon' },
      {
        type: 'ReminderAdded',
        playerId: 'josh',
        reminderId: 'poison',
        sourceCharacterId: 'poisoner',
        sourcePlayerId: 'dom',
        label: 'Poisoned',
        expires: 'dusk',
      },
      { type: 'Executed', playerId: 'josh' },
      { type: 'CharacterChanged', playerId: 'josh', characterId: 'chef', cause: 'pithag' },
      { ...death, playerId: 'dom' },
    ],
  );
  expect(immediateTorDeath(state)?.tor).toEqual({ characterId: 'drunk', alignment: 'evil' });
  const tell: GameEvent = { type: 'TorDeathShown', playerId: 'josh' };
  expect(() => apply(state, { ...tell, playerId: 'dom' })).toThrow();
  const next = apply(state, tell);
  expect(immediateTorDeath(next)?.playerId).toBe('dom');
  expect(immediateTorDeath(apply(next, { ...tell, playerId: 'dom' }))).toBeUndefined();
});

it('shows each night death separately in the official Tor slot, before the Ravenkeeper', () => {
  const state = buildGame(
    [['Josh', 'ravenkeeper'], ...seats.slice(1)],
    [tor, ...night, death, { ...death, playerId: 'dom' }],
  );
  const plan = buildNightPlan(state, tb, 2);
  expect(immediateTorDeath(state)).toBeUndefined();
  const visits = plan.filter((s) => s.tor);
  expect(visits.map((s) => [s.actorIds, s.tor])).toEqual([
    [['josh'], { characterId: 'ravenkeeper', alignment: 'good' }],
    [['dom'], { characterId: 'poisoner', alignment: 'evil' }],
  ]);
  expect(plan.indexOf(visits[0]!)).toBeGreaterThan(plan.findIndex((s) => s.id === 'imp'));
  expect(plan.indexOf(visits[1]!)).toBeLessThan(plan.findIndex((s) => s.id === 'ravenkeeper'));
  const done = plan.slice(0, plan.indexOf(visits[1]!)).map((s): GameEvent => ({
    type: 'NightStepCompleted',
    night: 2,
    stepId: s.id,
    result: { kind: 'done' },
  }));
  const resumed = apply(state, ...done);
  expect(currentStep(resumed, buildNightPlan(resumed, tb, 2), 2)?.actorIds).toEqual(['dom']);
});

it('reveals a Hindu death before reincarnation and never repeats it in the night order', () => {
  const state = buildGame(seats, [tor, { ...tor, characterId: 'hindu' }, ...night, death]);
  expect(immediateTorDeath(state)?.tor?.characterId).toBe('washerwoman');
  const after = apply(
    state,
    { type: 'TorDeathShown', playerId: 'josh' },
    { type: 'HinduReincarnated', playerId: 'josh', characterId: 'beggar' },
  );
  expect(immediateTorDeath(after)).toBeUndefined();
  expect(buildNightPlan(after, tb, 2).some((s) => s.tor || s.kind === 'youare')).toBe(false);
});

it('does not reveal survivors, a departure, a seeming death or an ordinary game', () => {
  const state = buildGame(seats, [
    tor,
    ...day,
    { type: 'Executed', playerId: 'dom', survived: true },
    { ...death, cause: 'left' },
    { type: 'PlayerSeemedToDie', playerId: 'eve', cause: 'execution' },
  ]);
  expect(immediateTorDeath(state)).toBeUndefined();
  expect(immediateTorDeath(buildGame(seats, [...day, death]))).toBeUndefined();
});
it.each([
  ['day', day],
  ['night', night],
] as const)('finishes one Tor and Hindu handoff before the next death by %s', (_, phase) => {
  const n = buildGame(seats, [
    tor,
    { ...tor, characterId: 'hindu' },
    ...phase,
    death,
    { ...death, playerId: 'dom' },
  ]);
  const first = { type: 'TorDeathShown', playerId: 'josh' } as const;
  const second = { ...first, playerId: 'dom' };
  expect(immediateTorDeath(n)?.playerId).toBe('josh');
  const picked = apply(n, first);
  expect(immediateTorDeath(picked)).toBeUndefined();
  expect(pendingHindu(picked)?.playerId).toBe('josh');
  const back = apply(picked, {
    type: 'HinduReincarnated',
    playerId: 'josh',
    characterId: 'beggar',
  });
  expect(immediateTorDeath(back)).toBeUndefined();
  const told = apply(back, { type: 'HinduIntroduced', playerId: 'josh' });
  expect(immediateTorDeath(told)?.playerId).toBe('dom');
  const both = apply(told, second);
  expect(immediateTorDeath(both)).toBeUndefined();
  expect(pendingHindu(both)?.playerId).toBe('dom');
  // Earlier releases could record both old identities before the first reincarnation.
  const legacy = apply(n, first, second);
  expect(pendingHindu(legacy)?.playerId).toBe('josh');
  expect(immediateTorDeath(legacy)).toBeUndefined();
});
function preview(
  s: GameState,
  actor: string,
  ability: string,
  ids: string[],
  token: string | null = null,
) {
  const b = characterModule(ability).night;
  if (b?.kind !== 'choose') throw Error('Need a choice');
  return resolveChoice(ctx(s, actor), b, ids, {}, token).summary;
}
it.each([true, false])(
  'matches the handoff instructions to the actual night plan, Tor=%s',
  (hidden) => {
    const events = hidden ? [tor] : [];
    const n = game({ Fin: 'barber', Hal: 'pithag' }, events);
    const tbNight = buildGame(seats, [...events, ...night]);
    const result = [
      preview(n, 'cat', 'snakecharmer', ['eve']),
      preview(n, 'hal', 'pithag', ['jo'], 'artist'),
      preview(apply(n, die('fin')), 'eve', 'barber', ['ann', 'ben']),
      resolveDemonKill(game({ Eve: 'fanggu' }, events), 'eve', 'fin', {}, newId).lines,
      resolveDemonKill(tbNight, 'eve', 'eve', { starpass: 'dom' }, newId).lines,
      deathAftermath(game({ Hal: 'scarletwoman' }, events), 'eve').lines,
      proposeLeave(tbNight, 'eve', { newDemon: 'dom' }, newId).lines,
    ];
    for (const line of result) {
      const message = JSON.stringify(line);
      expect(/Tor · Keep/.test(message), message).toBe(hidden);
      expect(/told|tell both/i.test(message), message).toBe(!hidden);
    }
  },
);
it('the Barber preview keeps the team and drops borrowed abilities even with Tor hiding the handoffs', () => {
  const base = apply(game({ Fin: 'barber' }, [tor]), die('fin'));
  const held = choose(base, 'philosopher', [], 'dreamer');
  const summary = preview(held, 'eve', 'barber', ['dan', 'jo']);
  expect(summary).toContain('Philosopher (evil)');
  expect(summary).toContain('Witch (good)');
  expect(summary).not.toContain('Dreamer');
  expect(summary).toContain('Tor · Keep');
  const after = choose(held, 'barber', ['dan', 'jo']);
  expect(after.players.dan).toMatchObject({
    characterId: 'philosopher',
    alignmentOverride: 'evil',
    gainedAbility: null,
  });
  expect(after.players.jo).toMatchObject({
    characterId: 'witch',
    alignmentOverride: 'good',
    gainedAbility: null,
  });
});

it.each([true, false])(
  'warns privately when a swap would remove a pending Sage visit, Tor=%s',
  (hidden) => {
    const start = apply(game({ Ann: 'sage', Fin: 'barber' }, hidden ? [tor] : []), die('fin'));
    const hit = choose(start, 'vigormortis', ['ann']);
    const swap = (s: GameState) => preview(s, 'eve', 'barber', ['ann', 'ben']);
    expect(swap(hit)).toMatch(/Ann.*Sage.*Eve.*no automatic Sage visit/i);
    expect(swap(done(hit, 'sage', { kind: 'choice', playerIds: ['eve', 'jo'] }))).not.toContain(
      'Sage visit',
    );
    expect(swap(choose(start, 'vigormortis', ['ben']))).not.toContain('Sage visit');
    expect(preview(hit, 'eve', 'barber', ['gus', 'ben'])).not.toContain('Sage visit');
  },
);
