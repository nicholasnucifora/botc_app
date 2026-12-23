// Run with npx tsx scripts/audit-tb-chains.ts. These are small states just
// before a decision. They deliberately combine abilities from different sheets.
import assert from 'node:assert/strict';
import { TROUBLE_BREWING as tb } from '../src/data/scripts';
import { apply, buildGame, seatEvents, until, type SeatSpec } from '../src/engine/testing/builders';
import { change, die, done, extra, mark, newId } from '../src/engine/testing/snv';
import { killPlayer } from '../src/engine/resolution/kill';
import { resolveDemonKill } from '../src/engine/resolution/demonKill';
import { buildNightPlan } from '../src/engine/night/plan';
import { outsiderDiedToday } from '../src/engine/characters/bmr/minions';
import { proposeDayAction } from '../src/engine/day/actions';
import { gameEventSchema } from '../src/engine/model/events';
import { replay } from '../src/engine/reducer';

const counts = { redirects: 0, handoffs: 0, dayDeaths: 0, shots: 0 };
const night = until({ kind: 'night', night: 2 });
const day = until({ kind: 'day', day: 1 });
const poison = (id: string) => mark(id, 'Poisoned', 'poisoner');
const visitors: SeatSpec[] = [
  ['bar', 'barista', 'good'],
  ['bc', 'bonecollector', 'evil'],
  ['mat', 'matron', 'evil'],
  ['but', 'butcher', 'good'],
];

// Source-specific protection follows the attack onto the new target.
// Vary the source of the death, not just the final role.
for (const role of [
  'soldier',
  'ravenkeeper',
  'chef',
  'saint',
  'virgin',
  'empath',
  'fool',
  'sailor',
]) {
  for (const source of ['demon', 'other', 'hellslibrarian', 'assassin'] as const) {
    for (let mask = 0; mask < 512; mask++) {
      const on = (bit: number) => Boolean(mask & (1 << bit));
      const s = buildGame(
        [
          ['i', 'imp'],
          ['m', 'mayor'],
          ['t', role],
          ['k', 'monk'],
          ['n', 'innkeeper'],
          ['p', 'poisoner'],
        ],
        [
          ...night,
          ...(on(0) ? [poison('m')] : []),
          ...(on(1) ? [poison('t')] : []),
          ...(on(2) ? [mark('m', 'Safe', 'monk', 'k')] : []),
          ...(on(3) ? [mark('t', 'Safe', 'monk', 'k')] : []),
          ...(on(4) ? [mark('m', 'Safe', 'innkeeper', 'n')] : []),
          ...(on(5) ? [mark('t', 'Safe', 'innkeeper', 'n')] : []),
          ...(on(6) ? [poison('k')] : []),
          ...(on(7) ? [poison('n')] : []),
          ...(on(8) ? [mark('m', 'Sober & Healthy')] : []),
        ],
      );
      const hit = (answers: Record<string, string>) =>
        source === 'demon'
          ? resolveDemonKill(s, 'i', 'm', answers, newId)
          : killPlayer(s, 'm', source, answers, newId);
      const demon = source === 'demon';
      const safe = source !== 'assassin' && ((on(4) && !on(7)) || (demon && on(2) && !on(6)));
      const redirect = !safe && source !== 'assassin' && (!on(0) || on(8));
      const stopsDemon = demon && ((on(3) && !on(6)) || (role === 'soldier' && !on(1)));
      const stopsOther = (on(5) && !on(7)) || (['fool', 'sailor'].includes(role) && !on(1));
      const preview = hit({});
      const tag = [role, source, mask].join('/');
      assert.equal(
        preview.decisions.some((d) => d.id === 'mayor'),
        redirect,
        tag,
      );
      if (redirect) assert.equal(preview.events.length, 0, tag);
      const result = redirect ? hit({ mayor: stopsDemon ? 'nobody' : 't' }) : preview;
      const after = apply(s, ...result.events);
      const dead = redirect && !stopsDemon && !stopsOther;
      assert.equal(after.players.m!.alive, safe || redirect, tag);
      assert.equal(after.players.t!.alive, !dead, tag);
      assert.equal(
        after.deaths.some((d) => d.ravenkeeper),
        role === 'ravenkeeper' && dead,
        tag,
      );
      assert.equal(after.deaths.length, Number((!safe && !redirect) || dead), tag);
      counts.redirects++;
    }
  }
}

// A starpass at 3/4/5/6 non-Travellers, in both seating directions. Exercise
// Scarlet Woman priority, a blocked self-kill and a Barista bonus on either side.
for (let n = 3; n <= 6; n++)
  for (let v = 0; v <= 4; v++)
    for (let mask = 0; mask < 64; mask++) {
      const on = (bit: number) => Boolean(mask & (1 << bit));
      const seats: SeatSpec[] = [
        ['i', 'imp'],
        ['w', 'scarletwoman'],
        ['p', 'poisoner'],
        ['m', 'mayor'],
        ['s', 'soldier'],
        ['c', 'chef'],
      ];
      const table = [...seats.slice(0, n), ...visitors.slice(0, v)];
      const s = buildGame(on(5) ? table.reverse() : table, [
        ...night,
        ...(on(0) ? [poison('w')] : []),
        ...(on(1) ? [poison('i')] : []),
        ...(on(2) ? [mark('i', 'Safe', 'monk')] : []),
        mark(on(3) ? 'w' : on(4) ? 'p' : 'i', 'Acts Twice'),
      ]);
      const active = !on(1) && !on(2);
      const automatic = n >= 5 && !on(0);
      const tag = [n, v, mask].join('/');
      const hit = resolveDemonKill(s, 'i', 'i', { starpass: 'p' }, newId);
      assert.equal(
        hit.decisions.some((q) => q.id === 'starpass'),
        active && !automatic,
        tag,
      );
      const after = done(apply(s, ...hit.events), 'imp', { kind: 'choice', playerIds: ['i'] });
      const expected = !active ? 'i' : automatic ? 'w' : 'p';
      assert.deepEqual(
        Object.values(after.players)
          .filter((p) => p.alive && p.characterId === 'imp')
          .map((p) => p.id),
        [expected],
        tag,
      );
      const plan = buildNightPlan(after, tb, 2);
      assert.equal(
        plan.filter((st) => st.kind === 'character' && st.characterId === 'imp' && st.twice).length,
        Number(!active && !on(3) && !on(4)),
        tag,
      );
      counts.handoffs++;
    }

// Replay the actual log, including a changed character before the Godfather acts.
// An execution that failed to kill and a night death never count.
const roles = [
  'butler',
  'saint',
  'recluse',
  'drunk',
  'spy',
  'chef',
  'poisoner',
  'virgin',
  'slayer',
  'ravenkeeper',
];
for (const from of roles)
  for (const to of roles)
    for (const type of ['day', 'night', 'execution', 'protected'])
      for (const returned of [true, false]) {
        const events = [
          ...seatEvents([
            ['a', from],
            ['d', 'imp'],
            ['g', 'godfather'],
            ['e', 'empath'],
            ['c', 'chef'],
          ]),
          ...day,
          ...(type === 'night'
            ? []
            : type === 'day'
              ? [die('a')]
              : [{ type: 'Executed' as const, playerId: 'a', survived: type === 'protected' }]),
          { type: 'NightStarted' as const, night: 2 },
          ...(type === 'night' ? [die('a')] : []),
          ...(returned && type !== 'protected'
            ? [{ type: 'PlayerResurrected' as const, playerId: 'a', cause: 'shabaloth' as const }]
            : []),
          ...(from === to ? [] : [change('a', to)]),
        ];
        const s = replay(events.map((e) => gameEventSchema.parse(e)));
        assert.equal(
          outsiderDiedToday(s, 1),
          ['day', 'execution'].includes(type) &&
            ['butler', 'saint', 'recluse', 'drunk'].includes(from),
          [from, to, type, returned].join('/'),
        );
        counts.dayDeaths++;
      }

// A second Slayer chooses after the first one has already changed the Demon.
for (let n = 4; n <= 6; n++)
  for (let v = 0; v <= 4; v++)
    for (const first of ['a', 'b'])
      for (let mask = 0; mask < 16; mask++) {
        const on = (bit: number) => Boolean(mask & (1 << bit));
        const second = first === 'a' ? 'b' : 'a';
        const seats: SeatSpec[] = [
          ['a', 'slayer'],
          ['b', 'slayer'],
          ['i', 'imp'],
          ['w', 'scarletwoman'],
          ['s', 'soldier'],
          ['c', 'chef'],
        ];
        const s = buildGame(
          [...seats.slice(0, n), ...visitors.slice(0, v)],
          [
            extra('pope'),
            ...day,
            ...(on(0) ? [poison(first)] : []),
            ...(on(1) ? [poison(second)] : []),
            ...(on(2) ? [poison('w')] : []),
            ...(on(3) ? [mark(first, 'Sober & Healthy')] : []),
          ],
        );
        const hit = proposeDayAction(
          s,
          { kind: 'slayer', slayerId: first, targetId: 'i' },
          {},
          newId,
        );
        const after = apply(s, ...hit.events);
        const killed = !on(0) || on(3);
        const successor = killed && n >= 5 && !on(2);
        assert.equal(after.players.i!.alive, !killed);
        assert.equal(after.players.w!.characterId === 'imp', successor);
        assert.equal(hit.win?.winner, killed && !successor ? 'good' : undefined);
        if (!hit.win) {
          const next = proposeDayAction(
            after,
            { kind: 'slayer', slayerId: second, targetId: successor ? 'w' : 'i' },
            {},
            newId,
          );
          assert.equal(
            next.win?.winner,
            !on(1) && (successor || n < 5 || on(2)) ? 'good' : undefined,
          );
        }
        counts.shots++;
      }
console.log(counts);
