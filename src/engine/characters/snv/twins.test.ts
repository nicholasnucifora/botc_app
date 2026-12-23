import { describe, it, expect } from 'vitest';
import { characterModule } from '../registry';
import { gameEventSchema } from '../../model/events';
import { apply } from '../../testing/builders';
import {
  game,
  plan,
  choose,
  ctx,
  extra,
  change,
  die,
  done,
  next,
  dawn,
  mark,
  nightOf,
  newId,
  notes,
} from '../../testing/snv';
import { stepBehaviour, wokeForAbility } from '../../night/plan';
import { nightContext } from '../../night/brief';
import { detectWin, executionWin } from '../../resolution/wins';
import { proposeDayAction } from '../../day/actions';
import type { GameState } from '../../model/state';
import type { GameEvent } from '../../model/events';

const oldPair: GameEvent = { type: 'TwinChosen', playerId: 'ann' };
const table = (tor = false) =>
  game(
    { Hal: 'eviltwin' },
    [oldPair, ...(tor ? [extra('tor')] : [])],
    [['Lou', 'apprentice', 'evil']],
    1,
  );
function grant(n: GameState, twin = 'ben') {
  const b = characterModule('apprentice').night;
  if (b?.kind !== 'gain') throw Error('Expected gain');
  const grant = b.outcome(ctx(n, 'lou'), 'eviltwin', { twin });
  return done(apply(n, ...grant.events), 'apprentice', {
    kind: 'picked',
    characterId: 'eviltwin',
    playerIds: [],
  });
}
function meetings(n: GameState) {
  return plan(n).filter((s) => s.characterId === 'eviltwin' && s.actorIds.length === 2);
}
const pairs = (n: GameState) =>
  meetings(n)
    .map((s) => s.actorIds.join('/'))
    .sort();
function jack(n: GameState, target: string, role: string, twin?: string) {
  const b = characterModule('cacklejack').night;
  if (b?.kind !== 'decide') throw Error('Expected cacklejack');
  const a = { target, role, notMe: 'none', ...(twin && { twin }) };
  const c = ctx(n, 'max');
  return {
    questions: b.decisions(c, a),
    state: done(apply(n, ...b.resolve(c, a).events), 'cacklejack', {
      kind: 'choice',
      playerIds: [target],
    }),
  };
}
const withJack = () => game({ Hal: 'eviltwin' }, [oldPair], [['Max', 'cacklejack', 'evil']]);

describe('Every Evil Twin ability owns its own partnership', () => {
  it('an Apprentice gets a separate meeting and shows the real Traveller character', () => {
    const n = grant(table());
    expect(pairs(n)).toEqual(['hal/ann', 'lou/ben']);
    const step = meetings(n).find((s) => s.actorIds[0] === 'lou')!;
    const b = stepBehaviour(step, 1);
    if (b?.kind !== 'show') throw Error('Expected a card');
    expect(b.card(ctx(n, 'lou')).people).toEqual([
      { playerId: 'lou', characterId: 'apprentice' },
      { playerId: 'ben', characterId: 'dreamer' },
    ]);
  });
  it('Tor delivers four individual clues and credits only the two ability holders', () => {
    const n = grant(table(true));
    const cards = plan(n).filter((s) => s.otherTwin);
    expect(cards.map((s) => s.actorIds[0] + '/' + s.otherTwin!.playerId).sort()).toEqual([
      'ann/hal',
      'ben/lou',
      'hal/ann',
      'lou/ben',
    ]);
    expect(new Set(cards.map((s) => s.id)).size).toBe(4);
    expect(cards.flatMap((s) => wokeForAbility(n, s, 1) ?? []).sort()).toEqual(['hal', 'lou']);
    const partial = done(n, cards[0]!.id, { kind: 'done' });
    expect(plan(partial).filter((s) => s.otherTwin && s.id !== cards[0]!.id)).toHaveLength(3);
  });
  it('Tor checks the owner of each clue even when both pairs share a partner', () => {
    const n = apply(grant(table(true), 'ann'), mark('hal', 'Poisoned', 'poisoner'));
    const cards = plan(n).filter((s) => s.otherTwin && s.actorIds[0] === 'ann');
    expect(
      cards
        .map((s) => [s.otherTwin!.playerId, nightContext(n, 1, n.players.ann!, newId, s).sober])
        .sort(),
    ).toEqual([
      ['hal', false],
      ['lou', true],
    ]);
  });
  it('either good partner is fatal while their own source works', () => {
    const n = grant(table());
    expect(executionWin(n, 'ann')?.winner).toBe('evil');
    expect(executionWin(n, 'ben')?.winner).toBe('evil');
    const s = apply(n, mark('hal', 'Poisoned', 'poisoner'));
    expect(executionWin(s, 'ann')).toBeNull();
    expect(executionWin(s, 'ben')?.winner).toBe('evil');
    expect(detectWin(apply(s, die('eve')))).toBeNull();
    expect(detectWin(apply(s, die('eve'), die('lou')))?.winner).toBe('good');
  });
  it('a surviving second pair blocks a good win even after the first holder dies', () => {
    const n = apply(grant(table()), die('hal'), die('eve'));
    expect(detectWin(n)).toBeNull();
    expect(detectWin(apply(n, die('ben')))?.winner).toBe('good');
  });
  it('the working threat survives an execution that did not cause a death', () => {
    const d = dawn(apply(table(), die('ann')));
    const p = proposeDayAction(d, { kind: 'execute', playerId: 'ann' }, {}, newId);
    expect(p.win?.winner).toBe('evil');
    expect(executionWin(apply(d, die('hal')), 'ann', false)).toBeNull();
  });
  it('clears just the departed Apprentice, without erasing past actions', () => {
    const n = apply(grant(table()), { type: 'TravellerLeft', playerId: 'lou' });
    expect(pairs(n)).toEqual(['hal/ann']);
    expect(executionWin(n, 'ann')?.winner).toBe('evil');
    expect(executionWin(n, 'ben')).toBeNull();
  });
  it('marks an opposing Traveller as an exile choice only', () => {
    const n = apply(
      game(
        { Hal: 'eviltwin' },
        [{ type: 'TwinChosen', playerId: 'max' }],
        [['Max', 'matron', 'good']],
      ),
      { type: 'DawnReached', night: 2 },
      { type: 'NominationsOpened' },
    );
    const text = notes(n, 'eviltwin').join(' ');
    expect(text).toMatch(/exil/i);
    expect(text).not.toContain('is executed');
    expect(proposeDayAction(n, { kind: 'exile', playerId: 'max' }, {}, newId).win).toBeNull();
  });
  it('a Cacklejack-created duplicate asks for an opposing partner and can be good', () => {
    const n = withJack();
    const r = jack(n, 'ben', 'eviltwin', 'dan');
    expect(r.questions.find((d) => d.id === 'twin')?.options.map((o) => o.value)).toEqual([
      'dan',
      'eve',
      'hal',
      'max',
    ]);
    expect(pairs(r.state)).toEqual(['ben/dan']);
    expect(executionWin(r.state, 'ann')?.winner).toBe('evil');
    expect(executionWin(r.state, 'ben')?.winner).toBe('evil');
    expect(executionWin(r.state, 'dan')).toBeNull();
  });
  it('removing one source never moves the partner of another onto it', () => {
    const n = apply(grant(table()), change('hal', 'mutant'));
    expect(executionWin(n, 'ann')).toBeNull();
    expect(executionWin(n, 'ben')?.winner).toBe('evil');
    const back = apply(n, change('hal', 'eviltwin'));
    expect(plan(back).some((s) => s.id.startsWith('choose-twin-') && s.actorIds[0] === 'hal')).toBe(
      true,
    );
  });
  it('the Barber can move an Evil Twin without touching the Apprentice pair', () => {
    const n = grant(
      game({ Hal: 'eviltwin', Fin: 'barber' }, [oldPair], [['Lou', 'apprentice', 'evil']], 1),
    );
    const s = choose(apply(next(n), die('fin')), 'barber', ['hal', 'gus'], null, { twin: 'dan' });
    expect(pairs(s)).toEqual(['gus/dan']);
    expect(executionWin(s, 'ann')).toBeNull();
    expect(executionWin(s, 'gus')?.winner).toBe('evil');
    expect(executionWin(s, 'ben')?.winner).toBe('evil');
  });
  it('one changed team requires one decision, then only that pair meets', () => {
    const n = apply(next(grant(table())), {
      type: 'AlignmentChanged',
      playerId: 'ann',
      alignment: 'evil',
      cause: 'goon',
    });
    const asks = plan(n).filter((s) => s.id.startsWith('choose-twin-'));
    expect(asks.map((s) => s.actorIds)).toEqual([['hal']]);
    const b = stepBehaviour(asks[0]!, nightOf(n));
    if (b?.kind !== 'decide') throw Error('Expected decision');
    const result = b.resolve(ctx(n, 'hal'), { twin: 'cat' });
    const after = done(apply(n, ...result.events), asks[0]!.id, {
      kind: 'choice',
      playerIds: ['cat'],
    });
    expect(pairs(after)).toEqual(['hal/cat']);
    expect(executionWin(after, 'ben')?.winner).toBe('evil');
  });
});
describe('Partnerships across a single night', () => {
  it.each([false, true])(
    'a Barber transfer after the Pit-Hag meeting is a fresh introduction, Tor=%s',
    (tor) => {
      let n = apply(game({ Hal: 'pithag', Fin: 'barber' }, tor ? [extra('tor')] : []), die('fin'));
      n = choose(n, 'pithag', ['ben'], 'eviltwin', { twin: 'dan' });
      const visits = (s: GameState) =>
        plan(s).filter(
          (t) =>
            t.characterId === 'eviltwin' &&
            t.kind !== 'youare' &&
            !s.completedSteps.some((c) => c.stepId === t.id && c.night === 2),
        );
      expect(visits(n).flatMap((t) => t.actorIds)).toEqual(['ben', 'dan']);
      if (!tor) n = done(n, 'youare-ben', { kind: 'done' });
      for (const step of visits(n)) n = done(n, step.id, { kind: 'done' });
      const after = choose(n, 'barber', ['ben', 'gus'], null, { twin: 'eve' });
      expect(visits(after).flatMap((t) => t.actorIds)).toEqual(['gus', 'eve']);
      if (!tor) {
        const ids = plan(after).map((s) => s.id);
        expect(ids).toContain('youare-gus');
        expect(ids.indexOf('youare-gus')).toBeLessThan(ids.indexOf(visits(after)[0]!.id));
      }
    },
  );
  it('keeps two replacement decisions distinct, even with a shared former partner', () => {
    let n = apply(next(grant(table(true), 'ann')), {
      type: 'AlignmentChanged',
      playerId: 'ann',
      alignment: 'evil',
      cause: 'goon',
    });
    for (const [who, partner] of [
      ['lou', 'ben'],
      ['hal', 'jo'],
    ] as const) {
      const ask = plan(n).find((s) => s.id.startsWith('choose-twin-') && s.actorIds[0] === who)!;
      const b = stepBehaviour(ask, 2);
      if (b?.kind !== 'decide') throw Error('Missing choice');
      n = done(apply(n, ...b.resolve(ctx(n, who), { twin: partner }).events), ask.id, {
        kind: 'choice',
        playerIds: [partner],
      });
    }
    expect(
      plan(n)
        .filter((s) => s.otherTwin)
        .map((s) => s.actorIds[0] + '/' + s.otherTwin!.playerId)
        .sort(),
    ).toEqual(['ben/lou', 'hal/jo', 'jo/hal', 'lou/ben']);
    expect(plan(n).some((s) => s.id.startsWith('choose-twin-'))).toBe(false);
  });
  it('asks for a new partner when the opposing Traveller leaves', () => {
    const n = apply(
      game(
        { Hal: 'eviltwin' },
        [{ type: 'TwinChosen', playerId: 'max' }],
        [['Max', 'matron', 'good']],
      ),
      { type: 'TravellerLeft', playerId: 'max' },
    );
    const ask = plan(n).find((s) => s.id.startsWith('choose-twin-'))!;
    expect(ask.actorIds).toEqual(['hal']);
    const b = stepBehaviour(ask, 2);
    if (b?.kind !== 'decide') throw Error('Missing choice');
    expect(b.decisions(ctx(n, 'hal'), {})[0]?.options.map((o) => o.value)).not.toContain('max');
  });
});
it('the Demon execution preview accounts for all pairs still blocking good', () => {
  const n = apply(dawn(grant(table())), { type: 'NominationsOpened' });
  const preview = (s: GameState) => notes(s, 'vigormortis').join(' ');
  expect(preview(n)).toMatch(/2 pairs of Twins/);
  expect(preview(apply(n, die('hal')))).toMatch(/Lou.*Ben/);
  expect(preview(apply(n, die('hal'), die('lou')))).not.toContain('Twins');
});
it('reads a legacy pairing alongside a new one and clears only the specified owner', () => {
  const read = (e: GameEvent) => gameEventSchema.parse(JSON.parse(JSON.stringify(e)));
  const n = apply(
    game({ Hal: 'eviltwin' }, [read(oldPair)], [['Lou', 'apprentice', 'evil']], 1),
    read({ type: 'AbilityGained', playerId: 'lou', characterId: 'eviltwin', cause: 'apprentice' }),
    read({ type: 'TwinChosen', ownerId: 'lou', playerId: 'ben' }),
  );
  expect(pairs(n)).toEqual(['hal/ann', 'lou/ben']);
  const reset = apply(n, read({ type: 'TwinChosen', ownerId: 'hal', playerId: null }));
  expect(pairs(reset)).toEqual(['lou/ben']);
  expect(pairs(n)).toEqual(['hal/ann', 'lou/ben']);
});
it('asks for both partners before confirming a Barber exchange of two Evil Twins after a Cacklejack change', () => {
  const base = game({ Hal: 'eviltwin', Fin: 'barber' }, [oldPair], [['Max', 'cacklejack', 'evil']]);
  const n = apply(jack(base, 'ben', 'eviltwin', 'dan').state, die('fin'));
  const swap = characterModule('barber').night;
  if (swap?.kind !== 'choose') throw Error('Missing Barber step');
  const ids = ['hal', 'ben'];
  const questions = swap.decisions?.(ctx(n, 'eve'), ids, {}, null) ?? [];
  expect(questions.map((d) => d.id)).toEqual(['twin', 'twin2']);
  expect(questions[0]?.options.map((o) => o.value)).toContain('eve');
  expect(questions[1]?.options.map((o) => o.value)).toContain('jo');
  const after = choose(n, 'barber', ids, null, { twin: 'eve', twin2: 'jo' });
  expect(pairs(after)).toEqual(['ben/eve', 'hal/jo']);
  expect(plan(after).some((t) => t.id.startsWith('choose-twin-'))).toBe(false);
  expect(new Set(meetings(after).map((t) => t.id)).size).toBe(2);
});
