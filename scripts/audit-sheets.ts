// npx tsx scripts/audit-sheets.ts
import assert from 'node:assert/strict';
import { TRAVELLERS } from '../src/data/characters';
import { playableIds, sheetFragment, readHandout } from '../src/data/scripts/custom';
import { newGame } from '../src/app/gameLog';
import { readSavedGame, savedScript } from '../src/app/persistence/saveFormat';
import { mixedSheets } from '../src/engine/testing/mixedSheets';
import { sheetAdvice, sheetSizes, sizeLabel } from '../src/engine/setup/sheets';
import { bagAdvice } from '../src/engine/setup/bagAdvice';
import {
  randomReadyBag,
  preparedBagProblem,
  type PreparedBagContents,
} from '../src/engine/setup/preparedBags';
import { seeded, randomGame } from '../src/engine/testing/randomGame';
import { extras, options } from '../src/engine/testing/scriptExtras';
import { gameScript } from '../src/engine/setup/bootlegger';
import { JINXES, publicJinxes } from '../src/engine/setup/jinxes';
import { replay, applyEvent } from '../src/engine/reducer';
import { gameRecap } from '../src/engine/history/recap';
import { playedGame } from '../src/engine/history/stats';
import { tracksNominations } from '../src/engine/day/nominations';
import { loggedEventSchema } from '../src/engine/model/events';
import { dawnChanges } from '../src/engine/selectors/life';
import { seatedPlayers, appearsAlive } from '../src/engine/selectors/players';
import { openingAnnouncements } from '../src/engine/setup/announcements';

let advised = 0;
function checkBag(sheet: (typeof mixedSheets)[number], contents: PreparedBagContents) {
  const before = structuredClone(contents);
  const tips = bagAdvice(sheet, contents);
  assert.deepEqual(contents, before, 'Advice changed a bag');
  if (tips.length) advised++;
  for (const tip of tips) {
    assert(tip.roles.length && tip.roles.every((id) => sheet.characterIds.includes(id)), tip.title);
    if (tip.title === 'Evil can grow twice') {
      assert(!contents.storytellerCharacters.includes('spiritofivory'));
      assert(contents.characterIds.filter((id) => id === 'goon' || id === 'fanggu').length >= 2);
    }
  }
  return preparedBagProblem(sheet, contents);
}

const schema = loggedEventSchema.array();
let games = 0,
  bags = 0,
  nights = 0,
  optionalBags = 0;
const total = new Set<string>(),
  jinxes = new Set<string>();
for (const [index, sheet] of mixedSheets.entries()) {
  const sizes = sheetSizes(sheet);
  assert(sizes.length, sheet.name);
  assert.deepEqual(readHandout(sheetFragment(sheet))?.characterIds, sheet.characterIds);
  const seen = new Set<string>(),
    fabled = new Set<string>();
  const expected = publicJinxes(sheet);
  for (const j of expected) jinxes.add(j.first.id + '/' + j.second.id);
  for (let i = 0; i < 330; i++) {
    const count = sizes[i % sizes.length]!,
      seed = index * 1000 + i + 1;
    try {
      const deal = randomReadyBag(sheet, count, { random: seeded(seed) });
      if ('problem' in deal) throw Error(deal.problem);
      const contents = {
        ...deal.bag,
        ...deal.extras,
        playerCount: count,
        storytellerCharacters: [],
      };
      assert.equal(checkBag(sheet, contents), null);
      assert(!deal.extras.bluffs.includes(deal.bag.drunkBelieves ?? ''));
      const pinned = randomReadyBag(sheet, count, {
        random: seeded(seed + 10),
        keep: deal.bag.characterIds.slice(0, 3),
      });
      if ('problem' in pinned) throw Error(pinned.problem);
      assert.equal(checkBag(sheet, { ...contents, ...pinned.bag, ...pinned.extras }), null);
      bags += 2;
      const variants = [
        ['sentinel'],
        ['pope'],
        ['tor'],
        ['toymaker'],
        ['pope', 'sentinel'],
        ['tor', 'pope'],
        ['sentinel', 'toymaker'],
      ];
      for (const storytellerCharacters of variants) {
        const roll = randomReadyBag(sheet, count, { storytellerCharacters, random: seeded(seed) });
        if ('problem' in roll) continue; // An optional role may require more tokens than the sheet contains.
        const problem = checkBag(sheet, {
          ...roll.bag,
          ...roll.extras,
          playerCount: count,
          storytellerCharacters,
        });
        assert.equal(
          problem,
          null,
          JSON.stringify({ storytellerCharacters, problem, bag: roll.bag }),
        );
        optionalBags++;
      }

      const rule = i % 2 === 1 ? extras[Math.floor(i / 2) % extras.length]!.id : undefined;
      // The Djinn is derived from the public list. No need to add a Bootlegger just to force a jinx.
      const log = randomGame(
        sheet,
        count,
        seed,
        rule && rule !== 'djinn' ? (s) => options(s, rule) : undefined,
      );
      const stored = schema.parse(JSON.parse(JSON.stringify(log)));
      const events = stored.map((e) => e.event);
      const first = events.findIndex((e) => e.type === 'NightStarted');
      assert(first > 0);
      const setup = replay(events.slice(0, first));
      const announcements = openingAnnouncements(setup, gameScript(setup));
      assert.equal(
        announcements.some((a) => a.character.id === 'djinn'),
        !!expected.length,
      );
      if (rule && rule !== 'djinn') {
        assert(announcements.some((a) => a.character.id === rule));
        fabled.add(rule);
      }
      assert.equal(
        tracksNominations(setup),
        sheet.characterIds.some((id) => id === 'flowergirl' || id === 'towncrier'),
      );
      for (const p of seatedPlayers(setup)) {
        if (p.characterId) seen.add(p.characterId);
      }
      const save = readSavedGame(
        JSON.parse(JSON.stringify({ ...newGame('test', sheet, 'now'), events: stored })),
      );
      assert.deepEqual(savedScript(save), sheet);
      const half = Math.floor((first + events.length) / 2);
      const resumed = replay(save.events.slice(0, half).map((l) => l.event));
      assert.deepEqual(gameScript(resumed).characterIds, sheet.characterIds);
      const ending = save.events.slice(half).reduce((s, l) => applyEvent(s, l.event), resumed);
      const end = replay(events);
      assert(end.result);
      assert.deepEqual(ending.result, end.result);
      let state = setup;
      let alive = new Set<string>();
      for (const event of events.slice(first)) {
        if (event.type === 'NightStarted') {
          nights++;
          alive = new Set(
            seatedPlayers(state)
              .filter(appearsAlive)
              .map((p) => p.id),
          );
        }
        if (event.type === 'DawnReached') {
          const changes = dawnChanges(state, event.night);
          const now = seatedPlayers(state);
          assert.deepEqual(
            [...changes.died].sort(),
            now
              .filter((p) => alive.has(p.id) && !appearsAlive(p))
              .map((p) => p.id)
              .sort(),
          );
          assert.deepEqual(
            [...changes.back].sort(),
            now
              .filter((p) => !alive.has(p.id) && appearsAlive(p))
              .map((p) => p.id)
              .sort(),
          );
        }
        state = applyEvent(state, event);
      }
      const recap = gameRecap(stored, savedScript(save)).at(-1);
      assert(recap?.kind === 'over' && recap.winner === end.result.winner);
      const stats = playedGame({ id: 'test', events, endedAt: 60000, duration: 60000 });
      assert.equal(stats?.customName, sheet.name);
      assert.equal(stats?.winner, end.result.winner);
      games++;
    } catch (cause) {
      throw new Error(sheet.name + ' at ' + count + ' players, seed ' + seed, { cause });
    }
  }
  assert.deepEqual(
    sheet.characterIds.filter((id) => !seen.has(id)),
    sheetAdvice(sheet, sizes).unavailable,
  );
  const missing = TRAVELLERS.filter((t) => !seen.has(t.id));
  assert.deepEqual(missing, []);
  assert.equal(fabled.size, extras.length - 1);
  for (const id of seen) total.add(id);
  console.log(
    sheet.name,
    sizeLabel(sizes),
    sheet.characterIds.filter((id) => seen.has(id)).length + '/' + sheet.characterIds.length,
    'characters',
    expected.length,
    'jinxes',
  );
}
assert.deepEqual(
  playableIds.filter((id) => !total.has(id)),
  [],
);
assert.equal(
  jinxes.size,
  JINXES.filter((j) => playableIds.includes(j.first.id) && playableIds.includes(j.second.id))
    .length,
);
console.log({
  sheets: mixedSheets.length,
  games,
  bags,
  optionalBags,
  advised,
  nights,
  jinxes: jinxes.size,
});
