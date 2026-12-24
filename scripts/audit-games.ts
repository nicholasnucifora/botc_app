import assert from 'node:assert/strict';
import { TRAVELLERS } from '../src/data/characters';
import type { Script } from '../src/data/scripts';
import { noteText } from '../src/engine/day/note';
import { gameRecap } from '../src/engine/history/recap';
import { gameStats, playedGame, type PlayedGame } from '../src/engine/history/stats';
import { loggedEventSchema } from '../src/engine/model/events';
import type { GameEvent } from '../src/engine/model/events';
import type { GameState } from '../src/engine/model/state';
import { applyEvent, replay } from '../src/engine/reducer';
import { dawnChanges } from '../src/engine/selectors/life';
import {
  alignmentOf,
  appearsAlive,
  characterOf,
  seatedPlayers,
} from '../src/engine/selectors/players';
import { extras, options } from '../src/engine/testing/scriptExtras';
import { openingAnnouncements } from '../src/engine/setup/announcements';
import { gameScript } from '../src/engine/setup/bootlegger';
import { randomGame } from '../src/engine/testing/randomGame';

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

export function auditGames(script: Script) {
  const games: PlayedGame[] = [];
  const dealt = new Set<string>();
  const schema = loggedEventSchema.array();
  let nights = 0,
    returns = 0,
    dawns = 0,
    saves = 0,
    passes = 0,
    retirements = 0;

  const pairs = new Set<string>();
  let roleChanges = 0,
    teamChanges = 0;
  const travellerIds = new Set(TRAVELLERS.map((c) => c.id));
  // 200 ordinary games and 50 with four extra rules per player count. Only in memory.
  const extraPairs = new Set<string>();
  function run(seed: number, extraId?: string) {
    const count = 5 + (seed % 11);
    try {
      const log = randomGame(
        script,
        count,
        seed,
        extraId ? (s) => options(s, extraId) : seed > 2200 ? layeredGame : undefined,
      );
      const stored = schema.parse(JSON.parse(JSON.stringify(log)));
      const events = stored.map(({ event }) => event);
      const seats = events.flatMap((e) => (e.type === 'CharacterAssigned' ? [e.characterId] : []));
      if (extraId) {
        const setup = replay(
          events.slice(
            0,
            events.findIndex((e) => e.type === 'NightStarted'),
          ),
        );
        assert(
          openingAnnouncements(setup, gameScript(setup)).some((a) => a.character.id === extraId),
        );
        for (const role of seats.filter((r) => script.characterIds.includes(r)))
          extraPairs.add(extraId + '/' + role);
      }
      for (const id of seats.filter((id) => travellerIds.has(id))) {
        for (const role of seats.filter((r) => script.characterIds.includes(r)))
          pairs.add(id + '/' + role);
      }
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
        if (
          state &&
          (e.type === 'CharacterChanged' || e.type === 'AlignmentChanged') &&
          e.alignment &&
          e.alignment !== alignmentOf(state.players[e.playerId]!)
        )
          teamChanges++;
        state = applyEvent(state, e);
        if (e.type === 'CharacterChanged') roleChanges++;

        if (e.type === 'StormCatcherSaved') saves++;
        if (e.type === 'NightStepCompleted' && 'toymaker' in e.result && e.result.toymaker)
          passes++;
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
        id: script.id + '-' + seed,
        events,
        endedAt: seed * 60000,
        duration: 60000,
      });
      assert(played);
      assert.equal(played.winner, result.winner);
      games.push(played);
    } catch (cause) {
      throw new Error(
        `${script.name}, seed ${seed}, ${count} players, ${extraId ?? 'standard run'}`,
        { cause },
      );
    }
  }
  let seed = 0;
  while (seed < 2750) run(++seed);
  const expected = script.characterIds.length * travellerIds.size;
  const mixed = script.id.startsWith('custom-');
  if (mixed) while (pairs.size < expected && seed < 20000) run(++seed);
  assert.equal(pairs.size, expected);
  const regularGames = seed;
  // Deal until each character has been in a game with each announced extra.
  for (const { id } of extras) {
    const complete = () => script.characterIds.every((role) => extraPairs.has(id + '/' + role));
    for (let attempt = 0; attempt < (mixed ? 500 : 100) && !complete(); attempt++) run(++seed, id);
    assert(complete(), id + ' coverage');
  }
  console.log(
    `${seed - regularGames} extra games, ${extraPairs.size} pairings across ${extras.length} Fabled and Loric.`,
  );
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
  console.log(
    `${script.name}: ${pairs.size}/${expected} character and Traveller pairings dealt, ${roleChanges} character changes, ${teamChanges} alignment changes.`,
  );
}
