// Run with npx tsx scripts/audit-tb-verdicts.ts.
// Expected winners use the fixture counts, never the game's win or protection selectors.
import { buildNightPlan } from '../src/engine/night/plan';
import { TROUBLE_BREWING as tb } from '../src/data/scripts';
import assert from 'node:assert/strict';
import { apply, buildGame, until, type SeatSpec } from '../src/engine/testing/builders';
import { die, mark, newId } from '../src/engine/testing/snv';
import { proposeDayAction } from '../src/engine/day/actions';
import { detectWin, duskWin } from '../src/engine/resolution/wins';
import { gameEventSchema } from '../src/engine/model/events';
import type { GameEvent } from '../src/engine/model/events';
import type { GameState } from '../src/engine/model/state';

const day = [...until({ kind: 'day', day: 1 }), { type: 'NominationsOpened' } as const];
const spares: SeatSpec[] = [
  ['a', 'empath'],
  ['b', 'chef'],
  ['c', 'soldier'],
  ['d', 'monk'],
  ['e', 'butler'],
];
const guests: SeatSpec[] = [
  ['u', 'judge', 'evil'],
  ['v', 'butcher', 'good'],
  ['w', 'matron', 'good'],
  ['x', 'barista', 'evil'],
];
const poison = (id: string) => mark(id, 'Poisoned', 'poisoner');
const sober = (id: string) => mark(id, 'Sober & Healthy', 'barista');
const saved = (id: string) => mark(id, 'Survives Execution', 'devilsadvocate');
const turn = (playerId: string): GameEvent => ({
  type: 'AlignmentChanged',
  playerId,
  alignment: 'evil',
  cause: 'test',
});
const record = (s: GameState, events: GameEvent[]) =>
  apply(s, ...JSON.parse(JSON.stringify(events)).map((e: unknown) => gameEventSchema.parse(e)));
const counts = { executions: 0, second: 0, atDusk: 0, substitutions: 0 };

// Some states isolate individual abilities impossible in a standard bag.
// Combine already dead nominees, immunity, travellers, and impairment on either side of the five-player cutoff.
for (let n = 3; n <= 8; n++)
  for (let extras = 0; extras <= 4; extras++)
    for (let bits = 0; bits < 256; bits++) {
      const poisoned = (bits & 1) !== 0,
        clear = (bits & 2) !== 0,
        protectedPlayer = (bits & 4) !== 0;
      const out = (bits & 8) !== 0;
      const deadSW = (bits & 16) !== 0,
        swPoison = (bits & 32) !== 0,
        force = (bits & 64) !== 0,
        turned = (bits & 128) !== 0;
      const seats: SeatSpec[] = [
        ['imp', 'imp'],
        ['sw', 'scarletwoman'],
        ['saint', 'saint'],
        ...spares.slice(0, n - 3),
        ...guests.slice(0, extras),
      ];
      const s = buildGame(seats, [
        ...day,
        ...(out ? [die('saint')] : []),
        ...(deadSW ? [die('sw')] : []),
        ...(poisoned ? [poison('saint')] : []),
        ...(clear ? [sober('saint')] : []),
        ...(swPoison ? [poison('sw')] : []),
        ...(turned ? [turn('saint')] : []),
      ]);
      const alive = n - Number(out) - Number(deadSW);
      if (alive < 3) continue;
      const heir = !deadSW && !swPoison && alive >= 5;
      for (const id of ['saint', 'imp', 'sw']) {
        const before = protectedPlayer ? apply(s, saved(id)) : s;
        const p = proposeDayAction(
          before,
          { kind: 'execute', playerId: id },
          { judgeForced: force ? 'yes' : 'no' },
          newId,
        );
        const msg = JSON.stringify({ n, extras, bits, id });
        assert(!p.blocked, msg);
        const after = record(before, p.events);
        const death = !(protectedPlayer || (id === 'saint' && out) || (id === 'sw' && deadSW));
        const expected = !death
          ? undefined
          : id === 'imp'
            ? heir
              ? undefined
              : 'good'
            : id === 'saint' && (!poisoned || clear)
              ? turned
                ? 'good'
                : 'evil'
              : alive === 3
                ? 'evil'
                : undefined;
        assert.equal(p.win?.winner, expected, msg);
        assert.equal(after.executions.at(-1)?.died, death, msg);
        assert.equal(after.players.sw!.characterId === 'imp', death && id === 'imp' && heir, msg);
        assert.equal(duskWin(after, 1), null, msg);
        counts.executions++;
        if (!expected && extras >= 2 && id !== 'imp') {
          const again = proposeDayAction(
            after,
            { kind: 'execute', playerId: 'imp' },
            { judgeForced: 'no' },
            newId,
          );
          const stillSW =
            !deadSW && !swPoison && !(death && id === 'sw') && alive - Number(death) >= 5;
          assert(!again.blocked, msg);
          assert.equal(again.win?.winner, stillSW ? undefined : 'good', msg);
          assert.equal(record(after, again.events).executions.length, 2, msg);
          counts.second++;
        }
      }
    }
// Start from a real first apparent death. Compare ordinary victory with the Mayor's condition.
for (const hidden of [false, true])
  for (let n = 3; n <= 7; n++)
    for (let extras = 0; extras <= 4; extras++)
      for (let bits = 0; bits < 64; bits++) {
        const dead = !!(bits & 1),
          restored = !!(bits & 2),
          impaired = !!(bits & 4),
          evil = !!(bits & 8),
          corpse = !!(bits & 16),
          back = !!(bits & 32);
        const count = n - Number(dead && !back);
        if (count < 3) continue;
        const s = buildGame(
          [
            ['demon', hidden ? 'zombuul' : 'imp'],
            ['mayor', 'mayor'],
            ['fallen', 'spy'],
            ...spares.slice(0, n - 2),
            ...guests.slice(0, extras),
          ],
          [
            ...day,
            die('fallen'),
            ...(hidden
              ? [{ type: 'PlayerSeemedToDie', playerId: 'demon', cause: 'other' } as const]
              : []),
            ...(dead ? [die('mayor')] : []),
            ...(dead && back
              ? [{ type: 'PlayerResurrected', playerId: 'mayor', cause: 'professor' } as const]
              : []),
            ...(dead && !back && restored ? [mark('mayor', 'Has Ability', 'bonecollector')] : []),
            ...(impaired ? [poison('mayor')] : []),
            ...(evil ? [turn('mayor')] : []),
          ],
        );
        const after = corpse
          ? record(
              s,
              proposeDayAction(
                s,
                { kind: 'execute', playerId: 'fallen' },
                { judgeForced: 'no' },
                newId,
              ).events,
            )
          : s;
        const wins =
          (!dead || back || restored) &&
          !impaired &&
          !corpse &&
          count + extras - Number(hidden) === 3;
        assert.equal(detectWin(after), null);
        assert.equal(
          duskWin(after, 1)?.winner,
          wins ? (evil ? 'evil' : 'good') : undefined,
          JSON.stringify({ hidden, n, extras, bits }),
        );
        counts.atDusk++;
      }
// A Scapegoat redirects the execution itself, even if a Judge forced the vote.
for (let n = 3; n <= 8; n++)
  for (const side of ['good', 'evil'])
    for (const target of ['imp', 'saint'])
      for (let bits = 0; bits < 16; bits++) {
        const accept = !!(bits & 1),
          disabled = !!(bits & 2),
          force = !!(bits & 4),
          poisoned = !!(bits & 8);
        const s = buildGame(
          [
            ['imp', 'imp'],
            ['saint', 'saint'],
            ['sw', 'scarletwoman'],
            ['sc', 'scapegoat', side],
            ['j', 'judge', 'good'],
            ...spares.slice(0, n - 3),
          ],
          [...day, ...(disabled ? [poison('sc')] : []), ...(poisoned ? [poison('saint')] : [])],
        );
        const p = proposeDayAction(
          s,
          { kind: 'execute', playerId: target },
          { scapegoat: accept ? 'yes' : 'no', judgeForced: force ? 'yes' : 'no' },
          newId,
        );
        const changed = accept && !disabled && side === (target === 'imp' ? 'evil' : 'good');
        const after = record(s, p.events);
        assert.equal(after.executions.at(-1)?.playerId, changed ? 'sc' : target);
        assert.equal(
          p.win?.winner,
          changed
            ? undefined
            : target === 'imp'
              ? n < 5
                ? 'good'
                : undefined
              : !poisoned || n === 3
                ? 'evil'
                : undefined,
        );
        counts.substitutions++;
      }

// A fresh sequence from a nomination through the following night's information step.
// A returning Undertaker only wakes for a real death by execution.
let nominations = 0;
for (const nominator of ['spy', 'chef', 'drunk', 'saint', 'poisoner']) {
  for (let n = 3; n <= 7; n++)
    for (let bits = 0; bits < 512; bits++) {
      const on = (flag: number) => !!(bits & flag);
      const st = buildGame(
        [
          ['vir', 'virgin'],
          ['nom', nominator, ...(nominator === 'drunk' ? ['chef'] : [])] as SeatSpec,
          ['imp', 'imp'],
          ...spares.slice(0, n - 3),
          ['ut', 'undertaker'],
          ['sc', 'scapegoat', on(1) ? 'evil' : 'good'],
          ['judge', 'judge', 'good'],
          ['but', 'butcher', 'evil'],
        ],
        [
          ...day,
          die('ut'),
          ...(on(2) ? [poison('nom')] : []),
          ...(on(4) ? [poison('vir')] : []),
          ...(on(8) ? [sober('vir')] : []),
          ...(on(16) ? [saved('nom')] : []),
          ...(on(32) ? [poison('sc')] : []),
          ...(on(256) ? [die('sc')] : []),
        ],
      );
      const actual = nominator === 'chef';
      const spy = nominator === 'spy' && !on(2);
      const eligible = (!on(4) || on(8)) && (actual || (spy && on(64)));
      const substitute = eligible && !on(32) && !on(256) && on(128) && (spy || !on(1));
      const dies = eligible && (substitute || !on(16));
      const p = proposeDayAction(
        st,
        { kind: 'virgin', virginId: 'vir', nominatorId: 'nom' },
        { register: on(64) ? 'yes' : 'no', scapegoat: on(128) ? 'yes' : 'no' },
        newId,
      );
      const msg = JSON.stringify({ nominator, n, bits });
      assert(!p.blocked, msg);
      assert(!p.decisions.some((d) => d.id === 'judgeForced'), msg);
      const after = record(st, p.events);
      assert.equal(after.executions.length, Number(eligible), msg);
      if (eligible) assert.equal(after.executions[0]?.playerId, substitute ? 'sc' : 'nom', msg);
      assert.equal(after.deaths.length - st.deaths.length, Number(dies), msg);
      assert.equal(p.win?.winner, dies && !substitute && n === 3 ? 'evil' : undefined, msg);
      if (!p.win) {
        const night = apply(
          after,
          { type: 'PlayerResurrected', playerId: 'ut', cause: 'professor' },
          { type: 'NightStarted', night: 2 },
        );
        assert.equal(
          buildNightPlan(night, tb, 2).some((t) => t.characterId === 'undertaker'),
          dies,
          msg,
        );
      }
      nominations++;
    }
}
console.log({ ...counts, nominations });
