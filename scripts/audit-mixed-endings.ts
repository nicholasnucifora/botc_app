// npx tsx scripts/audit-mixed-endings.ts
// Compare the actual Pit-Hag night step with an independent, deliberately
// small table model. Only the initial seating is shared between the two.
import assert from 'node:assert/strict';
import { customScriptSchema } from '../src/data/scripts/custom';
import { seatEvents, until, type SeatSpec } from '../src/engine/testing/builders';
import { ctx, die, mark } from '../src/engine/testing/snv';
import { buildNightPlan, stepBehaviour } from '../src/engine/night/plan';
import { choiceDecisions, resolveChoice } from '../src/engine/night/choice';
import { proposeDayAction } from '../src/engine/day/actions';
import { apply } from '../src/engine/testing/builders';
import { replay } from '../src/engine/reducer';
import { detectWin } from '../src/engine/resolution/wins';
import type { GameEvent } from '../src/engine/model/events';

const roles = [
  'imp',
  'pithag',
  'slayer',
  'scarletwoman',
  'eviltwin',
  'chef',
  'monk',
  'sage',
  'dreamer',
  'empath',
  'undertaker',
  'flowergirl',
  'oracle',
];
const sheet = customScriptSchema.parse({
  id: 'custom-' + '7'.repeat(32),
  name: 'One more death',
  characterIds: [...roles, 'pukka', 'zombuul', 'gambler', 'investigator', 'seamstress'],
});
const seats: SeatSpec[] = roles.map((r, i) => [String.fromCharCode(97 + i), r]);
seats.push(['t', 'butcher', 'good']);
function* orders(pool: string[], depth = 4): Generator<string[]> {
  if (!depth) {
    yield [];
    return;
  }
  for (const id of pool)
    for (const rest of orders(
      pool.filter((p) => p !== id),
      depth - 1,
    ))
      yield [id, ...rest];
}
const counts = { good: 0, evil: 0, continued: 0 };
let cases = 0,
  successions = 0,
  executions = 0;
for (const n of [3, 4, 5, 6, 7]) {
  const ordinary = seats.slice(0, n).map(([id]) => id);
  const here = [...ordinary, 't'];
  for (const impaired of ['', 'd', 'e']) {
    if (impaired && !ordinary.includes(impaired)) continue;
    const events: GameEvent[] = [
      { type: 'GameCreated', scriptId: sheet.id, customScript: sheet, gameId: 'endings' },
      ...seatEvents(seats).slice(1),
      { type: 'TwinChosen', ownerId: 'e', playerId: 't' },
      ...until({ kind: 'night', night: 2 }),
      ...seats.slice(n, -1).map(([id]) => die(id)),
      ...(impaired ? [mark(impaired, 'Drunk', 'sweetheart')] : []),
    ];
    const state = replay(events);
    const step = buildNightPlan(state, sheet, 2).find((s) => s.id === 'pithag')!;
    const b = stepBehaviour(step, 2);
    assert(b?.kind === 'choose');
    for (const made of ['pukka', 'zombuul'])
      for (const order of orders(here)) {
        const living = new Set(here);
        const demons = new Map([
          ['a', 'imp'],
          ['c', made],
        ]);
        let heir: string | undefined;
        const hidden = new Set<string>();
        let expected = 'continued';
        const processed: string[] = [];
        for (const id of order) {
          const count = () => living.size - Number(living.has('t'));
          const role = demons.get(id);
          const inherits =
            role && !heir && living.has('d') && impaired !== 'd' && count() - hidden.size >= 5;
          if (role === 'zombuul') hidden.add(id);
          else {
            living.delete(id);
            demons.delete(id);
          }
          if (role && inherits) {
            heir = role;
            demons.set('d', role);
          }
          processed.push(id);
          const blocked = impaired !== 'e' && living.has('e') && living.has('t');
          if (!demons.size && !blocked) expected = 'good';
          else if (count() <= 2) expected = 'evil';
          if (expected !== 'continued') break;
        }
        const desc = JSON.stringify({ n, impaired, made, order });
        const answers = Object.fromEntries(
          [...order, 'none'].map((id, i) => ['death' + (i + 1), id]),
        );
        const c = ctx(state, 'b');
        const prompts = choiceDecisions(c, b, ['c'], answers, made);
        const result = resolveChoice(c, b, ['c'], answers, made);
        const after = replay([...events, ...result.events]);
        assert.deepEqual(
          after.deaths.slice(state.deaths.length).map((d) => d.playerId),
          processed,
          desc,
        );
        assert.equal(prompts.length, processed.length + Number(expected === 'continued'), desc);
        assert.equal(after.players.d!.characterId, heir ?? 'scarletwoman', desc);
        assert.equal(detectWin(after)?.winner ?? 'continued', expected, desc);
        if (heir) successions++;
        counts[expected as keyof typeof counts]++;
        cases++;
        if (expected !== 'continued') continue;
        const day = apply(after, { type: 'DawnReached', night: 2 }, { type: 'NominationsOpened' });
        for (const id of ordinary.filter((id) => living.has(id))) {
          const count = living.size - Number(living.has('t'));
          const role = demons.get(id);
          const seems = role === 'zombuul' && !hidden.has(id);
          const succeeds =
            role &&
            !hidden.has(id) &&
            !heir &&
            living.has('d') &&
            impaired !== 'd' &&
            count - hidden.size >= 5;
          const demonCount = demons.size - Number(!!role && !seems) + Number(!!succeeds);
          const stillBlocked = impaired !== 'e' && living.has('e') && living.has('t') && id !== 'e';
          const verdict =
            !demonCount && !stillBlocked
              ? 'good'
              : count - Number(!seems) <= 2
                ? 'evil'
                : 'continued';
          const result = proposeDayAction(
            day,
            { kind: 'execute', playerId: id },
            {},
            () => 'preview',
          );
          const why = desc + ' then execute ' + id;
          assert(!result.blocked, why);
          assert.equal(result.decisions.length, 0, why);
          assert.equal(result.win?.winner ?? 'continued', verdict, why);
          const final = apply(day, ...result.events);
          assert.equal(final.players[id]!.alive, seems, why);
          assert.equal(
            final.players.d!.characterId,
            succeeds ? role : (heir ?? 'scarletwoman'),
            why,
          );
          executions++;
        }
      }
  }
}
console.log({ cases, ...counts, successions, executions });
