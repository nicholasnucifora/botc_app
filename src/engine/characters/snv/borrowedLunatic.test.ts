import { it, expect } from 'vitest';
import { game, choose, plan, extra, ctx, next, die, mark, change, done } from '../../testing/snv';
import { apply } from '../../testing/builders';
import { choiceDecisions, resolveChoice } from '../../night/choice';
import { stepBehaviour, workingLunatics } from '../../night/plan';
import { chooseCount, choosePrompt } from '../../night/behaviour';
import { alignmentOf } from '../../selectors/players';
import { abilityWorks } from '../../selectors/status';
import { gameEventSchema, type GameEvent } from '../../model/events';
const sheet: GameEvent[] = [
  extra('bootlegger'),
  {
    type: 'BootleggerSet',
    choices: { characterIds: ['lunatic', 'pukka', 'po', 'shabaloth'], rules: [] },
  },
];
const start = (...events: GameEvent[]) =>
  game({ Ann: 'lunatic', Eve: 'vigormortis' }, [...sheet, ...events]);
const pick = (s = start(), believes = 'po') =>
  choose(s, 'philosopher', [], 'lunatic', { believes });
it('chooses only a Demon from the extended public sheet and restores the same token after reload', () => {
  const n = start(),
    t = plan(n).find((s) => s.id === 'philosopher')!,
    b = stepBehaviour(t, 2);
  if (b?.kind !== 'choose') throw Error('Missing choice');
  const c = ctx(n, 'jo');
  const opts = choiceDecisions(c, b, [], {}, 'lunatic');
  expect(opts[0]?.options.map((o) => o.value).sort()).toEqual([
    'fanggu',
    'nodashii',
    'po',
    'pukka',
    'shabaloth',
    'vigormortis',
    'vortox',
  ]);
  for (const believes of ['', 'imp', 'chef'])
    expect(resolveChoice(c, b, [], { believes }, 'lunatic').events).toEqual([]);
  const events = resolveChoice(c, b, [], { believes: 'shabaloth' }, 'lunatic').events;
  const restored = done(
    apply(n, ...events.map((e) => gameEventSchema.parse(JSON.parse(JSON.stringify(e))))),
    'philosopher',
    { kind: 'picked', characterId: 'lunatic', playerIds: [] },
  );
  const reveal = plan(restored).find((s) => s.kind === 'youare' && s.actorIds[0] === 'jo');
  expect(reveal?.characterId).toBe('shabaloth');
  expect(restored.players.jo?.characterId).toBe('philosopher');
  expect(alignmentOf(restored.players.jo!)).toBe('good');
  const later = next(restored);
  const attack = stepBehaviour(
    plan(later).find((s) => s.id === 'lunatic-philosopher')!,
    3,
  );
  if (attack?.kind !== 'choose') throw Error('Missing borrowed attack');
  expect(chooseCount(attack, ctx(later, 'jo'))).toBe(2);
});
it.each([true, false])(
  'only the borrowed Lunatic reaches the Demon until the Philosopher dies, Tor=%s',
  (tor) => {
    const s = pick(start(...(tor ? [extra('tor')] : [])));
    expect(workingLunatics(s).map((p) => p.id)).toEqual(['jo']);
    expect(abilityWorks(s, 'ann')).toBe(false);
    const messages = plan(s).filter((t) => t.newLunaticId);
    expect(messages.map((t) => t.actorIds)).toEqual([['eve']]);
    expect(messages[0]?.message).toBe('Jo is the Lunatic.');
    expect(plan(s).some((t) => t.kind === 'youare')).toBe(!tor);
    const attacked = choose(choose(next(s), 'lunatic', ['dan']), 'lunatic-philosopher', ['ben']);
    const shared = plan(attacked).filter(
      (t) => t.id.endsWith('-told') && t.characterId === 'lunatic',
    );
    expect(shared.map((t) => t.message)).toEqual(['Jo is the Lunatic. Tonight they chose Ben.']);
    expect(attacked.deaths).toHaveLength(0);
    const after = apply(attacked, die('jo'));
    expect(workingLunatics(after).map((p) => p.id)).toEqual(['ann']);
    expect(
      plan(after).filter((t) => t.id.endsWith('-told') && t.characterId === 'lunatic'),
    ).toEqual(shared);
  },
);
it('a borrowed Pukka gets a separate pretend hit on its first night', () => {
  const s = pick(start(), 'pukka');
  const attacked = choose(s, 'lunatic-philosopher-attack', ['ben']);
  expect(plan(attacked).find((t) => t.id === 'lunatic-philosopher-attack-told')?.actorIds).toEqual([
    'eve',
  ]);
  expect(abilityWorks(attacked, 'ben')).toBe(true);
});
it('a borrowed Po charges on a declined turn with matching instructions and is lost on a character change', () => {
  const s = next(done(next(pick()), 'lunatic-philosopher', { kind: 'declined' }));
  const b = stepBehaviour(
    plan(s).find((t) => t.id === 'lunatic-philosopher')!,
    4,
  );
  if (b?.kind !== 'choose') throw Error('Expected choice');
  expect(chooseCount(b, ctx(s, 'jo'))).toBe(3);
  expect(choosePrompt(b, ctx(s, 'jo'))).toContain('Choose 3');
  expect(workingLunatics(apply(s, change('jo', 'chef'))).map((p) => p.id)).toEqual(['ann']);
});
it('a failed Philosopher choice never introduces a second Lunatic or reports their selections after they sober up', () => {
  const s = pick(apply(start(), mark('jo', 'Poisoned', 'poisoner')));
  expect(plan(s).some((t) => t.newLunaticId)).toBe(false);
  expect(workingLunatics(s).map((p) => p.id)).toEqual(['ann']);
  expect(plan(next(s)).some((t) => t.id === 'lunatic-philosopher')).toBe(false);
});
it('includes the borrowed Lunatic only once in the ordinary first-night introductions', () => {
  const s = pick(game({ Ann: 'lunatic', Eve: 'vigormortis' }, sheet, [], 1));
  expect(workingLunatics(s).map((p) => p.id)).toEqual(['jo']);
  expect(plan(s).some((t) => t.newLunaticId)).toBe(false);
  expect(plan(s).filter((t) => t.id === 'demoninfo')).toHaveLength(1);
  expect(plan(s).filter((t) => t.kind === 'youare' && t.actorIds[0] === 'jo')).toHaveLength(1);
});
