/** Longer Bad Moon Rising playthrough check. Run with npx tsx scripts/audit-bmr.ts. */
import assert from 'node:assert/strict';
import { TRAVELLERS } from '../src/data/characters';
import { BAD_MOON_RISING as script } from '../src/data/scripts';
import { noteText } from '../src/engine/day/note';
import { gameRecap } from '../src/engine/history/recap';
import { gameStats, playedGame, type PlayedGame } from '../src/engine/history/stats';
import { loggedEventSchema } from '../src/engine/model/events';
import type { GameEvent } from '../src/engine/model/events';
import type { GameState } from '../src/engine/model/state';
import { applyEvent, replay } from '../src/engine/reducer';
import { dawnChanges } from '../src/engine/selectors/life';
import { appearsAlive, characterOf, seatedPlayers } from '../src/engine/selectors/players';
import { randomGame } from '../src/engine/testing/randomGame';

const games: PlayedGame[] = [];
const dealt = new Set<string>();
const schema = loggedEventSchema.array();
let nights = 0,
  returns = 0,
  dawns = 0,
  saves = 0,
  passes = 0,
  retirements = 0;

function layeredGame(state: GameState): GameEvent[] {
  const good = seatedPlayers(state).filter((p) =>
    ['townsfolk', 'outsider'].includes(characterOf(p)?.team ?? ''),
  );
  return [
    ...['angel', 'stormcatcher', 'toymaker', 'spiritofivory'].map((characterId): GameEvent => ({
      type: 'StorytellerCharacterAdded',
      characterId,
    })),
    { type: 'AngelProtectionSet', playerIds: [good[0]!.id] },
    { type: 'StormCatcherNamed', characterId: good[1]!.characterId! },
  ];
}

// 200 ordinary games and 50 with four extra rules per player count. Only in memory.
for (let seed = 1; seed <= 2750; seed++) {
  const count = 5 + (seed % 11);
  try {
    const log = randomGame(script, count, seed, seed > 2200 ? layeredGame : undefined);
    const stored = schema.parse(JSON.parse(JSON.stringify(log)));
    const events = stored.map(({ event }) => event);
    let state: GameState | null = null;
    let aliveAtDusk = new Set<string>();
    for (const e of events) {
      if (e.type === 'NightStarted' && state)
        aliveAtDusk = new Set(
          seatedPlayers(state)
            .filter(appearsAlive)
            .map((p) => p.id),
        );
      if (e.type === 'DawnReached' && state) {
        dawns++;
        const { died, back } = dawnChanges(state, e.night);
        const now = seatedPlayers(state);
        assert.deepEqual(
          [...died].sort(),
          now
            .filter((p) => aliveAtDusk.has(p.id) && !appearsAlive(p))
            .map((p) => p.id)
            .sort(),
          'Deaths at dawn',
        );
        assert.deepEqual(
          [...back].sort(),
          now
            .filter((p) => !aliveAtDusk.has(p.id) && appearsAlive(p))
            .map((p) => p.id)
            .sort(),
          'Returns at dawn',
        );
      }
      state = applyEvent(state, e);
      if (e.type === 'StormCatcherSaved') saves++;
      if (e.type === 'NightStepCompleted' && 'toymaker' in e.result && e.result.toymaker) passes++;
      if (e.type === 'StorytellerCharacterRemoved' && e.characterId === 'angel') retirements++;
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
assert(saves > 0 && passes > 0 && retirements > 0);
console.log(
  `${dawns} dawns checked, ${saves} Storm Catcher saves, ${passes} Toymaker passes, Angel ended ${retirements} times.`,
);
const stats = gameStats(games);
assert.equal(stats.goodWins + stats.evilWins, games.length);
console.log(
  `${games.length} games, ${nights} nights, ${returns} revivals. All ${script.characterIds.length} characters and ${TRAVELLERS.length} Travellers appeared.`,
);
