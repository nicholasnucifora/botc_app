/** Longer Bad Moon Rising playthrough check. Run with npx tsx scripts/audit-bmr.ts. */
import assert from 'node:assert/strict';
import { TRAVELLERS } from '../src/data/characters';
import { BAD_MOON_RISING as script } from '../src/data/scripts';
import { noteText } from '../src/engine/day/note';
import { gameRecap } from '../src/engine/history/recap';
import { gameStats, playedGame, type PlayedGame } from '../src/engine/history/stats';
import { loggedEventSchema } from '../src/engine/model/events';
import { replay } from '../src/engine/reducer';
import { randomGame } from '../src/engine/testing/randomGame';

const games: PlayedGame[] = [];
const dealt = new Set<string>();
const schema = loggedEventSchema.array();
let nights = 0,
  returns = 0;

// 200 games per player count. No network calls and no reads or writes to a real host.
for (let seed = 1; seed <= 2200; seed++) {
  const count = 5 + (seed % 11);
  try {
    const log = randomGame(script, count, seed);
    const stored = schema.parse(JSON.parse(JSON.stringify(log)));
    const events = stored.map(({ event }) => event);
    for (const e of events) {
      if (e.type === 'CharacterAssigned') dealt.add(e.characterId);
      if (e.type === 'NightStarted') nights++;
      if (e.type === 'PlayerResurrected') returns++;
    }
    const result = replay(events).result;
    assert(result, 'Unfinished game');
    const review = gameRecap(stored, script);
    assert.equal(review[0]?.kind, 'start');
    const end = review.at(-1);
    assert(end?.kind === 'over');
    assert.equal(end.winner, result.winner);
    for (const beat of review)
      for (const line of beat.lines) {
        assert.doesNotMatch(noteText(line, beat.state), /undefined|null|\?|^$|\(\)/);
      }
    const played = playedGame({
      id: 'bmr-' + seed,
      events,
      endedAt: seed * 60000,
      duration: 60000,
    });
    assert(played);
    assert.equal(played.winner, result.winner);
    games.push(played);
  } catch (cause) {
    throw new Error(`Bad Moon Rising, seed ${seed}, ${count} players`, { cause });
  }
}
const missing = [...script.characterIds, ...TRAVELLERS.map((c) => c.id)].filter(
  (id) => !dealt.has(id),
);
assert.deepEqual(missing, []);
const stats = gameStats(games);
assert.equal(stats.goodWins + stats.evilWins, games.length);
console.log(
  `${games.length} games, ${nights} nights, ${returns} revivals. All ${script.characterIds.length} characters and ${TRAVELLERS.length} Travellers appeared.`,
);
