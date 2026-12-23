import { it, expect, describe } from 'vitest';
import { apply } from '../../testing/builders';
import { game, plan, done, die, change, extra, next, newId, mark, choose } from '../../testing/snv';
import type { GameState } from '../../model/state';
import type { GameEvent } from '../../model/events';
import { stepBehaviour } from '../../night/plan';
import { toymakerPass } from '../storyteller/toymaker';
import { hinduChoices, pendingHindu } from '../storyteller/hindu';
import { immediateTorDeath } from '../storyteller/tor';
import { stepNotices } from '../../night/brief';
import { resurrect } from '../bmr/townsfolk';
import { infoKeyFor } from '../tb/oneOfTwo';
import { abnormalSinceDawn } from './mathematician';

const sheet: GameEvent[] = [
  extra('bootlegger'),
  {
    type: 'BootleggerSet',
    choices: {
      characterIds: ['washerwoman', 'professor', 'shabaloth', 'lunatic', 'pukka', 'grandmother'],
      rules: [],
    },
  },
];
const revive = (s: GameState, id = 'ann') => apply(s, ...resurrect(s, id, 'shabaloth'));
const visits = (s: GameState, id = 'ann') =>
  plan(s).filter(
    (t) =>
      t.kind === 'character' &&
      t.actorIds.includes(id) &&
      !s.completedSteps.some((c) => c.stepId === t.id && c.night === 2),
  );
const info = (playerId: string): GameEvent => ({
  type: 'StartingInfoSet',
  characterId: 'washerwoman',
  playerId,
  shownCharacterId: 'dreamer',
  playerIds: ['ben', 'cat'],
});
describe('Repeated returns with an extended sheet', () => {
  it('clears only the returning Washerwoman’s prepared clue when the Pope has two copies', () => {
    const s = apply(
      game({ Ann: 'washerwoman', Gus: 'washerwoman', Eve: 'shabaloth', Ben: 'dreamer' }, [
        ...sheet,
        extra('pope'),
      ]),
      info('ann'),
      info('gus'),
      die('ann'),
    );
    const back = revive(s);
    expect(visits(back)).toHaveLength(1);
    expect(back.startingInfo[infoKeyFor(back.players.ann!, 'washerwoman')]).toBeUndefined();
    expect(back.startingInfo[infoKeyFor(back.players.gus!, 'washerwoman')]?.playerIds).toEqual([
      'ben',
      'cat',
    ]);
  });
  it('a Shabaloth return, new attack and Professor return require fresh choices twice', () => {
    const n = game({ Ann: 'washerwoman', Eve: 'shabaloth', Gus: 'professor' }, sheet);
    const first = revive(apply(n, die('ann')));
    const id = visits(first)[0]!.id;
    const told = done(apply(first, info('ann')), id, { kind: 'done' });
    const hit = choose(told, 'shabaloth', ['ann', 'ben']);
    const saved = choose(hit, 'professor', ['ann']);
    expect(visits(saved)).toHaveLength(1);
    expect(visits(saved)[0]!.id).not.toEqual(id);
    expect(saved.startingInfo['washerwoman@ann']).toBeUndefined();
    expect(told.startingInfo['washerwoman@ann']).toBeDefined();
  });
  it('does not reuse an old visit when one intervening life ended before giving a clue', () => {
    const s = game({ Ann: 'grandmother', Eve: 'shabaloth' }, sheet);
    const first = revive(apply(s, die('ann')));
    const shown = done(first, visits(first)[0]!.id, { kind: 'players', playerIds: ['ben'] });
    const second = revive(apply(shown, die('ann')));
    const third = revive(apply(second, die('ann')));
    expect(visits(third)).toHaveLength(1);
    expect(visits(third)[0]?.first).toBe(true);
  });
  it('a former Washerwoman made into one again by a Pit-Hag starts with a clean choice', () => {
    const n = apply(
      game({}, sheet),
      change('ann', 'washerwoman'),
      info('ann'),
      change('ann', 'sage'),
      change('ann', 'washerwoman'),
    );
    expect(n.startingInfo['washerwoman@ann']).toBeUndefined();
  });
  it('a recurring ability that has missed its slot waits until next night, even after three returns', () => {
    let n = game({ Ann: 'snakecharmer', Cat: 'juggler', Eve: 'shabaloth' }, sheet);
    for (let i = 0; i < 3; i++) n = revive(apply(n, die('ann')));
    expect(visits(n)).toHaveLength(0);
    expect(
      plan(next(n)).filter((t) => t.actorIds.includes('ann') && t.characterId === 'snakecharmer'),
    ).toHaveLength(1);
  });
});

it('a Clockmaker created by the Pit-Hag and swapped by a Barber gets a fresh clue for each new holder', () => {
  const initial = game({ Ann: 'mathematician', Hal: 'pithag', Fin: 'barber' });
  const made = choose(initial, 'pithag', ['ann'], 'clockmaker');
  expect(visits(made)[0]?.characterId).toBe('clockmaker');
  const told = done(made, visits(made)[0]!.id, { kind: 'number', value: 2 });
  const hit = choose(told, 'vigormortis', ['fin']);
  const swap = choose(hit, 'barber', ['ann', 'ben']);
  const waiting = visits(swap, 'ben');
  expect(waiting.map((t) => t.characterId)).toEqual(['clockmaker']);
  expect(waiting[0]?.first).toBe(true);
  expect(plan(swap).findIndex((s) => s.id === 'youare-ben')).toBeLessThan(
    plan(swap).findIndex((s) => s.id === waiting[0]!.id),
  );
  expect(visits(done(swap, waiting[0]!.id, { kind: 'number', value: 3 }), 'ben')).toHaveLength(0);
});
const lunatic = (other = 'fanggu', extras: GameEvent[] = []) =>
  apply(game({ Ann: 'lunatic', Gus: other, Ivy: 'mathematician' }, [...sheet, ...extras]), {
    type: 'DrunkCharacterChosen',
    playerId: 'ann',
    believedCharacterId: 'vortox',
  });
const cards = (s: GameState) =>
  plan(s).filter(
    (t) => t.kind === 'told' && t.characterId === 'lunatic' && t.message?.includes('Tonight'),
  );
describe('Lunatic choices after Demon changes', () => {
  it.each([true, false])('keeps each Demon handoff private, Tor=%s', (tor) => {
    const turn = done(lunatic('fanggu', tor ? [extra('tor')] : []), 'lunatic', {
      kind: 'choice',
      playerIds: ['ben'],
    });
    const shown = cards(turn);
    expect(shown.map((t) => t.actorIds)).toEqual([['eve'], ['gus']]);
    expect(new Set(shown.map((t) => t.id)).size).toBe(2);
    const once = done(turn, shown[0]!.id, { kind: 'done' });
    expect(
      cards(once)
        .filter((t) => !once.completedSteps.some((c) => c.stepId === t.id))
        .map((t) => t.actorIds),
    ).toEqual([['gus']]);
    expect(cards(apply(once, die('eve'))).map((t) => t.id)).toEqual([shown[1]!.id]);
  });
  it('a Pit-Hag creating a second Demon later does not send a previous attack to the new one', () => {
    const s = done(lunatic('seamstress'), 'lunatic', { kind: 'choice', playerIds: ['jo'] });
    const after = apply(s, change('gus', 'fanggu'));
    expect(cards(after).map((t) => t.actorIds)).toEqual([['eve']]);
  });
  it('curing the Lunatic later cannot give the Demon a choice that never reached them', () => {
    const s = done(apply(lunatic('seamstress'), mark('ann', 'Poisoned', 'poisoner')), 'lunatic', {
      kind: 'choice',
      playerIds: ['ben'],
    });
    expect(cards(s)).toHaveLength(0);
    expect(
      cards(apply(s, { type: 'ReminderRemoved', reminderId: s.reminders.at(-1)!.id })),
    ).toHaveLength(0);
  });
  it('a Lunatic who drew Pukka and attacked on the first night still counts for the Mathematician', () => {
    const n = apply(game({ Ann: 'lunatic', Eve: 'pukka', Ivy: 'mathematician' }, sheet, [], 1), {
      type: 'DrunkCharacterChosen',
      playerId: 'ann',
      believedCharacterId: 'pukka',
    });
    const attack = done(
      done(n, 'lunatic-attack', { kind: 'choice', playerIds: ['ben'] }),
      'pukka',
      { kind: 'choice', playerIds: ['cat'] },
    );
    expect(abnormalSinceDawn(attack, 1, 'ivy').map((t) => t.playerId)).toContain('ann');
    expect(cards(attack)).toHaveLength(1);
  });
  it('doubles a pretend Pukka attack on night one instead of its fake introduction', () => {
    const s = apply(
      game(
        { Ann: 'lunatic', Eve: 'pukka' },
        [...sheet, extra('toymaker')],
        [['Max', 'barista', 'good']],
        1,
      ),
      { type: 'DrunkCharacterChosen', playerId: 'ann', believedCharacterId: 'pukka' },
      mark('ann', 'Acts Twice', 'barista', 'max'),
    );
    const turns = (n: GameState) =>
      plan(n).filter((t) => t.characterId === 'lunatic' && t.actorIds[0] === 'ann');
    expect(turns(s).map((t) => stepBehaviour(t, 1)?.kind)).toEqual([
      'fakeDemonInfo',
      'choose',
      'choose',
    ]);
    const [one, two] = turns(s).slice(1);
    expect(two?.toymaker?.pretend).toBe(true);
    const passed = done(s, one!.id, { kind: 'declined' });
    expect(turns(passed)).toHaveLength(2);
    expect(toymakerPass(passed)).toBeUndefined();
    const both = done(done(s, one!.id, { kind: 'choice', playerIds: ['ben'] }), two!.id, {
      kind: 'choice',
      playerIds: ['cat'],
    });
    expect(cards(both).map((t) => t.message)).toEqual([
      expect.stringContaining('Ben'),
      expect.stringContaining('Cat'),
    ]);
    const order = plan(both).map((t) => t.id);
    expect(order.indexOf(cards(both)[1]!.id)).toBeLessThan(order.indexOf('pukka'));
  });
  it('does not repeat a pretend attack after a Toymaker pass on a later double turn', () => {
    const n = done(
      apply(lunatic('seamstress', [extra('toymaker')]), mark('ann', 'Acts Twice')),
      'lunatic',
      { kind: 'declined' },
    );
    expect(plan(n).some((t) => t.id === 'lunatic-twice')).toBe(false);
    expect(cards(n)[0]?.message).toContain('no-one');
    expect(toymakerPass(n)).toBeUndefined();
  });
  it('a previous shared handoff is not repeated after upgrading a saved game', () => {
    const n = done(
      done(lunatic(), 'lunatic', { kind: 'choice', playerIds: ['ben'] }),
      'lunatic-told',
      { kind: 'done' },
    );
    expect(cards(n)).toHaveLength(0);
  });
  it('keeps handoffs separate on both Barista turns and counts the Lunatic once', () => {
    const n = done(
      done(apply(lunatic(), mark('ann', 'Acts Twice')), 'lunatic', {
        kind: 'choice',
        playerIds: ['ben'],
      }),
      'lunatic-twice',
      { kind: 'choice', playerIds: ['cat'] },
    );
    expect(cards(n)).toHaveLength(4);
    expect(new Set(cards(n).map((t) => t.id)).size).toBe(4);
    expect(abnormalSinceDawn(n, 2, 'ivy').map((t) => t.playerId)).toEqual(['ann']);
    for (const c of cards(n))
      expect(
        stepNotices(n, c, 2, newId)
          .map((x) => x.text)
          .join(' '),
      ).not.toMatch(/Eve.*Gus|Gus.*Eve/);
  });
});
it('gives each of four Hindu returns on the same seat its own Tor reveal, then the fifth death stays dead', () => {
  let n = game({ Ann: 'clockmaker' }, [extra('tor'), extra('hindu')]);
  for (let i = 1; i <= 4; i++) {
    const old = n.players.ann!.characterId;
    n = apply(n, die('ann'));
    expect(immediateTorDeath(n)?.tor.characterId).toBe(old);
    n = apply(n, { type: 'TorDeathShown', playerId: 'ann' });
    expect(pendingHindu(n)?.hindu.number).toBe(i);
    const characterId = hinduChoices(n).choices[0]!.id;
    n = apply(
      n,
      { type: 'HinduReincarnated', playerId: 'ann', characterId },
      { type: 'HinduIntroduced', playerId: 'ann' },
    );
    expect(n.players.ann?.alive).toBe(true);
    expect(pendingHindu(n)).toBeUndefined();
  }
  n = apply(n, die('ann'));
  expect(pendingHindu(n)).toBeUndefined();
  expect(
    plan(n)
      .filter((t) => t.tor)
      .map((t) => t.id),
  ).toEqual(['tor-death-5']);
  const words = stepNotices(
    n,
    plan(n).find((t) => t.id === 'dawn')!,
    2,
    newId,
  )
    .map((t) => t.text)
    .join(' ');
  expect(words).toContain('a Traveller and died again');
  expect(words).not.toMatch(/Clockmaker|Harlot|good|evil/);
});
