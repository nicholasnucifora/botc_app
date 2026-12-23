import { it, expect } from 'vitest';
import { apply } from '../../testing/builders';
import { game, plan, choose, ctx, die, extra, done, newId, mark, change } from '../../testing/snv';
import { stepNotices } from '../../night/brief';
import { stepBehaviour } from '../../night/plan';
import { alignmentOf } from '../../selectors/players';
import type { GameState } from '../../model/state';
import type { GameEvent } from '../../model/events';

const sheet: GameEvent[] = [
  extra('bootlegger'),
  { type: 'BootleggerSet', choices: { characterIds: ['lunatic'], rules: [] } },
];
function checkLunatic(n: GameState) {
  const step = plan(n).find((t) => t.id === 'youare-ben')!;
  expect(step.characterId).toBe('fanggu');
  expect(alignmentOf(n.players.ben!)).toBe('good');
  const brief = stepNotices(n, step, 2, newId)
    .map((t) => t.text)
    .join(' ');
  expect(brief).toContain('Lunatic');
  expect(brief).toContain('down (evil)');
  expect(brief).not.toContain('up (good)');
}
it('keeps a swapped Lunatic behind the chosen Demon token and team', () => {
  const n = apply(
    game({ Ann: 'lunatic', Fin: 'barber' }, sheet),
    { type: 'DrunkCharacterChosen', playerId: 'ann', believedCharacterId: 'fanggu' },
    die('fin'),
  );
  checkLunatic(choose(n, 'barber', ['ann', 'ben']));
});
it.each([true, false])('a Pit-Hag creates a Lunatic on an extended sheet, Tor=%s', (tor) => {
  const s = game({ Hal: 'pithag' }, [...sheet, ...(tor ? [extra('tor')] : [])]);
  const n = choose(s, 'pithag', ['ben'], 'lunatic');
  expect(plan(n).some((t) => t.kind === 'youare' && t.actorIds[0] === 'ben')).toBe(false);
  const pick = plan(n).find((t) => t.id.startsWith('choose-disguise-'))!;
  expect(pick.actorIds).toEqual(['ben']);
  const b = stepBehaviour(pick, 2);
  if (b?.kind !== 'decide') throw Error('Expected a private choice');
  const c = ctx(n, 'ben');
  expect(
    b
      .decisions(c, {})[0]!
      .options.map((o) => o.value)
      .sort(),
  ).toEqual(['fanggu', 'nodashii', 'vigormortis', 'vortox']);
  const after = done(apply(n, ...b.resolve(c, { believes: 'fanggu' }).events), pick.id, {
    kind: 'choice',
    playerIds: [],
  });
  if (tor) expect(plan(after).some((t) => t.kind === 'youare')).toBe(false);
  else checkLunatic(after);
  const told = plan(after).filter((t) => t.kind === 'told' && t.characterId === 'lunatic');
  expect(told.map((t) => t.actorIds)).toEqual([['eve']]);
  expect(told[0]?.message).toContain('Ben');
  expect(told[0]?.message).not.toMatch(/evil|Fang Gu/);
});
it('introduces a new Lunatic to each living Demon alone, only while the ability works', () => {
  const multi = game({ Ann: 'lunatic', Gus: 'fanggu', Fin: 'barber' }, sheet);
  const start = apply(
    multi,
    { type: 'DrunkCharacterChosen', playerId: 'ann', believedCharacterId: 'vortox' },
    die('fin'),
  );
  const n = choose(done(start, 'choose-barber', { kind: 'choice', playerIds: ['eve'] }), 'barber', [
    'ann',
    'ben',
  ]);
  const cards = (s: GameState) =>
    plan(s).filter((t) => t.kind === 'told' && t.characterId === 'lunatic');
  expect(cards(n).map((s) => s.actorIds)).toEqual([['eve'], ['gus']]);
  expect(new Set(cards(n).map((s) => s.id)).size).toBe(2);
  expect(cards(apply(n, mark('ben', 'Poisoned', 'poisoner')))).toHaveLength(0);
  expect(cards(apply(n, die('eve'))).map((s) => s.actorIds)).toEqual([['gus']]);
});
it('an older log missing the Drunk’s believed role asks in private and never offers the real token', () => {
  const n = apply(game(), change('ben', 'drunk'));
  const pick = plan(n).find((t) => t.id.startsWith('choose-disguise-'))!;
  expect(plan(n).some((t) => t.kind === 'youare' && t.actorIds[0] === 'ben')).toBe(false);
  const b = stepBehaviour(pick, 2);
  if (b?.kind !== 'decide') throw Error('Expected a private choice');
  const c = ctx(n, 'ben');
  expect(b.decisions(c, {})[0]?.options.map((o) => o.value)).toContain('artist');
  const after = apply(n, ...b.resolve(c, { believes: 'artist' }).events);
  expect(plan(after).find((t) => t.id === 'youare-ben')?.characterId).toBe('artist');
});
