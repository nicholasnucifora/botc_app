// npx tsx scripts/audit-tb-sequences.ts
// Small exhaustive tables. Use the seats, teams and effects supplied in each
// fixture as the independent reference, without using the game's selectors.
import assert from 'node:assert/strict';
import type { Answer } from '../src/engine/night/behaviour';
import type { GameState } from '../src/engine/model/state';
import { characterModule } from '../src/engine/characters/registry';
import { apply, buildGame, until, type SeatSpec } from '../src/engine/testing/builders';
import { ctx, newId, mark, die, extra } from '../src/engine/testing/snv';
import { resolveChoice } from '../src/engine/night/choice';
import { resolveDemonKill } from '../src/engine/resolution/demonKill';
import { proposeDayAction } from '../src/engine/day/actions';

const night = until({ kind: 'night', night: 2 });
const day = until({ kind: 'day', day: 1 });
const poison = (id: string) => mark(id, 'Poisoned', 'poisoner');
const truth = mark('a', 'Sober & Healthy');
const counts = { chef: 0, empath: 0, fortuneteller: 0, attacks: 0, slayer: 0 };
function* orders(ids: string[]): Generator<string[]> {
  if (!ids.length) yield [];
  for (const id of ids)
    for (const others of orders(ids.filter((p) => p !== id))) yield [id, ...others];
}
function numberCheck(
  s: GameState,
  role: 'chef' | 'empath',
  expected: number,
  lo: number,
  hi: number,
) {
  const ability = characterModule(role).night;
  assert(ability?.kind === 'number');
  const answer = ability.answer(ctx(s, 'a'));
  assert.equal(answer.truth, expected);
  const values = [answer.truth, ...answer.options.map((o) => o.value)].sort((a, b) => a - b);
  assert.deepEqual(
    values,
    Array.from({ length: hi - lo + 1 }, (_, i) => lo + i),
  );
  counts[role]++;
}

const others: SeatSpec[] = [
  ['i', 'imp'],
  ['p', 'spy'],
  ['r', 'recluse'],
  ['m', 'matron', 'evil'],
  ['g', 'gunslinger', 'good'],
  ['s', 'soldier'],
];
const names = others.map(([name]) => name);
const evil = (id: string) => ['i', 'p', 'm'].includes(id);
const base = buildGame([['a', 'empath'], ...others], day);
// All 720 seat orders, counting a Spy/Recluse separately on the left and right.
for (const order of orders(names)) {
  const seats = order.map((id) => others.find(([name]) => id === name)!);
  const setup = buildGame([['a', 'chef'], ...seats], until({ kind: 'night', night: 1 }));
  for (const condition of ['plain', 'r', 'p', 'both', 'barista']) {
    const s = apply(
      setup,
      ...(condition === 'plain'
        ? []
        : condition === 'barista'
          ? [truth]
          : condition === 'both'
            ? [poison('r'), poison('p')]
            : [poison(condition)]),
    );
    const fixed = condition === 'barista' || condition === 'both';
    const pairs = (test: (id: string) => boolean) =>
      order.slice(1).filter((id, i) => test(id) && test(order[i]!)).length;
    numberCheck(
      s,
      'chef',
      pairs(evil),
      pairs((id) => evil(id) && (id !== 'p' || fixed || condition === 'p')),
      pairs((id) => evil(id) || (id === 'r' && !fixed && condition !== 'r')),
    );
  }
  // Apply seat swaps on the way to each order, then remove neighbours.
  const current = [...names];
  let moved = base;
  for (const [index, id] of order.entries()) {
    const from = current.indexOf(id);
    if (index === from) continue;
    const swapped = current[index]!;
    moved = apply(moved, { type: 'SeatsSwapped', playerIds: [id, swapped] });
    current[from] = swapped;
    current[index] = id;
  }
  assert.deepEqual(moved.seating, ['a', ...order]);
  for (let deaths = 0; deaths < 64; deaths++) {
    const gone = names.filter((_, i) => deaths & (1 << i));
    const s = apply(moved, ...gone.map(die), { type: 'NightStarted', night: 2 });
    const live = order.filter((id) => !gone.includes(id));
    const near = [...new Set([...live.slice(0, 1), ...live.slice(-1)])];
    const n = near.filter(evil).length;
    numberCheck(s, 'empath', n, n - Number(near.includes('p')), n + Number(near.includes('r')));
    numberCheck(apply(s, truth), 'empath', n, n, n);
  }
}
// Every pair after an Imp passes to the Spy. Dead Demons count. A Barista
// overrides both the fixed red herring and optional Recluse registrations.
const teller = characterModule('fortuneteller').night;
assert(teller?.kind === 'choose');
for (const playerId of ['a', 'r', 'g', 's']) {
  const first = buildGame(
    [['a', 'fortuneteller'], ...others],
    [{ type: 'RedHerringSet', playerId }, ...night],
  );
  const passed = apply(first, ...resolveDemonKill(first, 'i', 'i', {}, newId).events);
  assert.equal(passed.players.p?.characterId, 'imp');
  for (const before of [first, passed]) {
    for (let mask = 0; mask < 16; mask++) {
      const s = apply(before, ...['a', 'r', 'g', 's'].filter((_, i) => mask & (1 << i)).map(die));
      for (const mode of ['plain', 'poison', 'truth']) {
        const current = mode === 'plain' ? s : apply(s, mode === 'truth' ? truth : poison('r'));
        for (const [i, id] of current.seating.entries())
          for (const other of current.seating.slice(i + 1)) {
            const ids = [id, other];
            const answer: Answer<boolean> = resolveChoice(
              ctx(current, 'a'),
              teller,
              ids,
              {},
              null,
            ).yesNo!;
            const yes =
              ids.includes('i') ||
              (before === passed && ids.includes('p')) ||
              (mode !== 'truth' && ids.includes(playerId));
            assert.equal(answer.truth, yes);
            assert.deepEqual(
              answer.options.map((o) => o.value),
              !yes && mode === 'plain' && ids.includes('r') ? [true] : [],
            );
            counts.fortuneteller++;
          }
      }
    }
  }
}
// Protection, impaired sources, deflections and an Imp killing themself.
const table: SeatSpec[] = [
  ['i', 'imp'],
  ['m', 'mayor'],
  ['s', 'soldier'],
  ['a', 'scarletwoman'],
  ['k', 'monk'],
  ['n', 'innkeeper'],
  ['b', 'butcher', 'evil'],
];
for (const target of ['i', 'm', 's', 'a', 'b']) {
  for (let flags = 0; flags < 256; flags++) {
    const on = (bit: number) => Boolean(flags & (1 << bit));
    const s = buildGame(table, [
      ...(on(7)
        ? [extra('stormcatcher'), { type: 'StormCatcherNamed' as const, characterId: 'mayor' }]
        : []),
      ...night,
      ...(on(0) ? [poison('i')] : []),
      ...(on(1) ? [poison(target)] : []),
      ...(on(2) ? [mark(target, 'Safe', 'monk', 'k')] : []),
      ...(on(3) ? [poison('k')] : []),
      ...(on(4) ? [mark(target, 'Safe', 'innkeeper', 'n')] : []),
      ...(on(5) ? [poison('n')] : []),
      ...(on(6) ? [die('a')] : []),
    ]);
    const safe =
      on(0) ||
      (on(2) && !on(3)) ||
      (on(4) && !on(5)) ||
      (target === 's' && !on(1)) ||
      (target === 'm' && on(7)) ||
      (target === 'i' && on(1));
    const alreadyDead = target === 'a' && on(6);
    const preview = resolveDemonKill(s, 'i', target, {}, newId);
    const bounce = !safe && target === 'm' && !on(1);
    assert.equal(
      preview.decisions.some((d) => d.id === 'mayor'),
      bounce,
      target + ' ' + flags,
    );
    const result = bounce ? resolveDemonKill(s, 'i', target, { mayor: target }, newId) : preview;
    const after = apply(s, ...result.events);
    assert.equal(after.players[target]!.alive, safe && !alreadyDead, target + ' ' + flags);
    assert.equal(after.players.a!.characterId === 'imp', target === 'i' && !safe && !on(6));
    counts.attacks++;
  }
}
// Living Travellers of either team never take the Scarlet Woman over the
// five non-Traveller threshold. Only an effective, unspent shot can kill.
for (let alive = 3; alive <= 6; alive++)
  for (let visitors = 0; visitors <= 4; visitors++) {
    for (let flags = 0; flags < 8; flags++) {
      const s = buildGame(
        [
          ['l', 'slayer'],
          ['i', 'imp'],
          ['w', 'scarletwoman'],
          ...table.slice(1, 3),
          ['k', 'chef'],
          ...(
            [
              ['b', 'bishop', 'good'],
              ['t', 'thief', 'evil'],
              ['u', 'butcher', 'evil'],
              ['f', 'gunslinger', 'good'],
            ] as SeatSpec[]
          ).slice(0, visitors),
        ],
        [
          ...day,
          ...['m', 's', 'k'].slice(0, 6 - alive).map(die),
          ...(flags & 1 ? [poison('l')] : []),
          ...(flags & 2 ? [poison('w')] : []),
          ...(flags & 4 ? [mark('l', 'No Ability', 'slayer')] : []),
        ],
      );
      const proposal = proposeDayAction(
        s,
        { kind: 'slayer', slayerId: 'l', targetId: 'i' },
        {},
        newId,
      );
      const after = apply(s, ...proposal.events);
      const hit = !(flags & 5);
      assert.equal(after.players.i!.alive, !hit);
      assert.equal(after.players.w!.characterId === 'imp', hit && alive >= 5 && !(flags & 2));
      counts.slayer++;
    }
  }
console.log(
  counts,
  Object.values(counts).reduce((a, b) => a + b, 0),
  'Trouble Brewing checks passed',
);
