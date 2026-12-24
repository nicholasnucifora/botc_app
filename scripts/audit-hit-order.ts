// npx tsx scripts/audit-hit-order.ts
// Compare every ordered set of hits with an independent small table model.
import assert from 'node:assert/strict';
import { customScriptSchema } from '../src/data/scripts/custom';
import { seatEvents, until, apply, type SeatSpec } from '../src/engine/testing/builders';
import { done, ctx, die, mark, next } from '../src/engine/testing/snv';
import { replay } from '../src/engine/reducer';
import { stepBehaviour, buildNightPlan } from '../src/engine/night/plan';
import { resolveChoice, choiceDecisions } from '../src/engine/night/choice';
import { alignmentOf } from '../src/engine/selectors/players';
import { detectWin } from '../src/engine/resolution/wins';
import { chooseCount } from '../src/engine/night/behaviour';

const roles = [
  'po',
  'scarletwoman',
  'poisoner',
  'goon',
  'soldier',
  'empath',
  'sage',
  'chef',
  'dreamer',
  'monk',
  'chambermaid',
];
const sheet = customScriptSchema.parse({
  id: 'custom-' + '3'.repeat(32),
  name: 'In the firing line',
  characterIds: [...roles, 'shabaloth', 'mayor', 'virgin', 'undertaker', 'barber'],
});
const ids = 'abcdefghijk'.split('');
function* ordered(pool: string[], n: number): Generator<string[]> {
  if (!n) {
    yield [];
    return;
  }
  for (const id of pool)
    for (const rest of ordered(
      pool.filter((p) => p !== id),
      n - 1,
    ))
      yield [id, ...rest];
}
let cases = 0;
const total = { continued: 0, good: 0, evil: 0, passes: 0, turned: 0 };
for (const demon of ['po', 'shabaloth']) {
  const seats: SeatSpec[] = roles.map((role, i) => [ids[i]!, i ? role : demon]);
  const setup = replay([
    { type: 'GameCreated', gameId: 'order', scriptId: sheet.id, customScript: sheet },
    ...seatEvents(seats).slice(1),
    ...until({ kind: 'night', night: 2 }),
  ]);
  const n3 = next(demon === 'po' ? done(setup, demon, { kind: 'declined' }) : setup);
  for (let n = 3; n <= 11; n++)
    for (const poisoned of ['', 'b', 'd', 'e'])
      for (const barista of ['', 'sober', 'twice']) {
        const initial = apply(
          n3,
          ...ids.slice(n).map(die),
          ...(poisoned ? [mark(poisoned, 'Poisoned', 'poisoner', 'c')] : []),
          ...(barista ? [mark('a', barista === 'sober' ? 'Sober & Healthy' : 'Acts Twice')] : []),
        );
        const step = buildNightPlan(initial, sheet, 3).find((t) => t.id === demon)!;
        const b = stepBehaviour(step, 3);
        if (b?.kind !== 'choose') throw Error('Missing attack');
        const context = ctx(initial, 'a');
        const size = demon === 'po' ? 3 : 2;
        assert.equal(chooseCount(b, context), size);
        for (const targets of ordered(ids.slice(0, 7), size)) {
          const living = new Set(ids.slice(0, n));
          const expected: string[] = [];
          let turned = false,
            successor = false;
          for (const t of targets) {
            if (!living.has(t)) continue;
            const poisonedNow = poisoned === t && living.has('c');
            if (t === 'd' && !poisonedNow) {
              turned = true;
              if (barista !== 'sober') break;
            }
            if (t === 'e' && !poisonedNow) continue;
            if (t === 'a')
              successor =
                living.size >= 5 && living.has('b') && !(poisoned === 'b' && living.has('c'));
            expected.push(t);
            living.delete(t);
            if (living.size === 2 || t === 'a') break;
          }
          const description = JSON.stringify({ demon, n, poisoned, barista, targets });
          assert.deepEqual(choiceDecisions(context, b, targets, {}, null), [], description);
          const result = resolveChoice(context, b, targets, {}, null);
          const after = apply(initial, ...result.events);
          assert.deepEqual(
            after.deaths.slice(initial.deaths.length).map((d) => d.playerId),
            expected,
            description,
          );
          assert.equal(alignmentOf(after.players.d!) === 'evil', turned, description);
          assert.equal(after.players.b?.characterId === demon, successor, description);
          const winner =
            !living.has('a') && !successor ? 'good' : living.size === 2 ? 'evil' : 'continued';
          assert.equal(detectWin(after)?.winner ?? 'continued', winner, description);
          if (successor) total.passes++;
          if (turned) total.turned++;
          total[winner]++;
          cases++;
        }
      }
}
console.log({ cases, ...total });
