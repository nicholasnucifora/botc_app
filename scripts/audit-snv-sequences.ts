import assert from 'node:assert/strict';
import { SECTS_AND_VIOLETS } from '../src/data/scripts';
import { getCharacter } from '../src/data/characters';
import { movedPoison, movePoison } from '../src/engine/characters/snv/poison';
import type { GameState } from '../src/engine/model/state';
import { alignmentOf } from '../src/engine/selectors/players';
import { detectWin, executionWin } from '../src/engine/resolution/wins';
import { remindersOn } from '../src/engine/selectors/status';
import { savantIdeas, seededRandom } from '../src/engine/day/savant';
import type { GameEvent } from '../src/engine/model/events';
import { apply } from '../src/engine/testing/builders';
import {
  game,
  choose,
  next,
  dawn,
  change,
  die,
  newId,
  mark,
  nightOf,
  plan,
  extra,
  number,
} from '../src/engine/testing/snv';

function pairs(seats: string[]): [string, string][] {
  return seats.flatMap((a, i) => seats.slice(i + 1).map((b): [string, string] => [a, b]));
}
function checkPlan(s: GameState, tor: boolean, changed: string[], why: string) {
  const steps = plan(s);
  const ids = steps.map((st) => st.id);
  assert.equal(new Set(ids).size, ids.length, why + ' duplicate steps ' + ids.join(','));
  const reveals = steps.filter((st) => st.kind === 'youare');
  assert.deepEqual(
    reveals.flatMap((st) => st.actorIds).sort(),
    tor ? [] : [...changed].sort(),
    why + ' private reveals',
  );
  if (!tor)
    for (const reveal of reveals) {
      const turn = steps.find(
        (st) =>
          st.kind === 'character' &&
          st.actorIds[0] === reveal.actorIds[0] &&
          !s.completedSteps.some((c) => c.stepId === st.id),
      );
      if (turn)
        assert(steps.indexOf(reveal) < steps.indexOf(turn), why + ' late reveal ' + ids.join(','));
    }
}
let changes = 0,
  swaps = 0;
for (const tor of [false, true]) {
  const extras = tor ? [extra('tor')] : [];
  const n = game({ Hal: 'pithag' }, extras);
  for (const id of n.seating)
    for (const role of SECTS_AND_VIOLETS.characterIds) {
      const why = 'Pit-Hag ' + id + ' ' + role + ' tor=' + tor;
      const old = n.players[id]!;
      const inPlay = n.seating.some((seat) => n.players[seat]?.characterId === role);
      const after = choose(n, 'pithag', [id], role, {
        twin: alignmentOf(old) === 'good' ? 'dan' : 'ann',
        death1: 'none',
      });
      assert.equal(after.players[id]?.characterId, inPlay ? old.characterId : role, why);
      assert.equal(alignmentOf(after.players[id]!), alignmentOf(old), why);
      if (!inPlay && getCharacter(role).team === 'demon')
        assert(
          after.seating.every((i) => after.players[i]?.alive),
          why,
        );
      checkPlan(after, tor, inPlay ? [] : [id], why);
      changes++;
    }
  const s = apply(game({ Fin: 'barber' }, extras), die('fin'));
  for (const [a, b] of pairs(s.seating)) {
    const why = 'Barber ' + a + ' ' + b + ' tor=' + tor;
    const after = choose(s, 'barber', [a, b]);
    for (const id of s.seating) {
      const from = id === a ? b : id === b ? a : id;
      assert.equal(
        after.players[id]?.characterId,
        s.players[from]?.characterId,
        why + ' token ' + id,
      );
      assert.equal(
        alignmentOf(after.players[id]!),
        alignmentOf(s.players[id]!),
        why + ' team ' + id,
      );
    }
    checkPlan(after, tor, [a, b], why);
    swaps++;
  }
}
console.log({ changes, swaps });

// Two choices for every eligible pair, including the same token twice. Each
// route starts at a different point in the Philosopher's life.
const choices = SECTS_AND_VIOLETS.characterIds.filter(
  (id) => id !== 'philosopher' && ['townsfolk', 'outsider'].includes(getCharacter(id).team),
);
const borrowers = game(
  {},
  [],
  [
    ['Lou', 'barista', 'good'],
    ['Max', 'bonecollector', 'evil'],
  ],
);
const bonus = (s: GameState) => apply(s, mark('jo', 'Acts Twice', 'barista', 'lou'));
const pending = (s: GameState) =>
  plan(s).filter(
    (st) =>
      st.kind === 'character' &&
      st.actorIds[0] === 'jo' &&
      !s.completedSteps.some((c) => c.night === nightOf(s) && c.stepId === st.id),
  );
let loans = 0;
for (const first of choices) {
  const early = choose(borrowers, 'philosopher', [], first);
  const again = choose(bonus(borrowers), 'philosopher', [], first);
  const later = bonus(next(early));
  const back = choose(next(apply(early, die('jo'))), 'bonecollector', ['jo']);
  for (const s of [again, later, back]) {
    const pick = s === again ? 'philosopher-twice' : 'philosopher';
    assert.deepEqual(
      pending(s).map((st) => st.id),
      [pick],
    );
    for (const second of choices) {
      const n = choose(s, pick, [], second);
      const why = first + ' to ' + second + ' on ' + pick + ' night ' + nightOf(s);
      assert.equal(n.players.jo?.gainedAbility, second, why);
      for (const id of n.seating) {
        const drunks = remindersOn(n, id).filter(
          (r) => r.sourcePlayerId === 'jo' && r.label === 'Drunk',
        );
        assert.equal(drunks.length, Number(n.players[id]?.characterId === second), why + ' ' + id);
      }
      const visit = [
        'clockmaker',
        'dreamer',
        'snakecharmer',
        'mathematician',
        'flowergirl',
        'towncrier',
        'oracle',
        'seamstress',
      ].includes(second);
      assert.deepEqual(
        pending(n).map((st) => st.characterId),
        visit ? [second] : [],
        why,
      );
      loans++;
    }
  }
}
console.log({ loans });

// Every distinct ten-seat ballot, including an empty one and a corrected hand.
// Then one of two changes that would rewrite it if current roles were used.
const base = dawn(game({ Ann: 'savant', Eve: 'fanggu' }, [], [], 1));
let ballots = 0;
for (let mask = 0; mask < 2 ** base.seating.length; mask++) {
  const voters = base.seating.filter((_, i) => mask & (1 << i));
  const n = apply(
    base,
    { type: 'NominationMade', nominationId: 'x', nominatorId: 'ben', nomineeId: 'fin' },
    { type: 'VoteRecorded', fixedRound: true, nominationId: 'x', voterId: 'dan', voted: true },
    { type: 'VoteRecorded', fixedRound: true, nominationId: 'x', voterId: 'dan', voted: false },
    ...voters.map((voterId): GameEvent => ({
      type: 'VoteRecorded',
      fixedRound: true,
      nominationId: 'x',
      voterId,
      voted: true,
    })),
    { type: 'NightStarted', night: 2 },
  );
  const evil = voters.filter((id) => ['dan', 'eve', 'hal'].includes(id)).length;
  for (const after of [choose(n, 'snakecharmer', ['eve']), choose(n, 'fanggu', ['fin'])]) {
    const hints = savantIdeas(dawn(after), 'ann', { random: seededRandom(mask + 1) }).filter(
      (h) => h.truth,
    );
    const vote = hints.find((h) => h.key === 'evil-voted')?.text;
    const outsider = hints.find((h) => h.key === 'outsider-voted')?.text;
    assert.equal(
      vote,
      !mask
        ? undefined
        : evil
          ? 'Exactly ' + evil + ' evil ' + (evil === 1 ? 'player' : 'players') + ' voted yesterday.'
          : 'No evil players voted yesterday.',
    );
    assert.equal(
      outsider,
      !mask
        ? undefined
        : voters.includes('fin')
          ? 'An Outsider voted yesterday.'
          : 'No Outsiders voted yesterday.',
    );
    ballots++;
  }
}
console.log({ ballots });

// Move both Demon and Minion seats. Include a dead Minion and a living Traveller.
let clocks = 0;
const clock = game({ Ben: 'fanggu' }, [], [['Lou', 'matron', 'evil']]);
for (const day of moves(dawn(apply(clock, die('hal'))))) {
  const s = apply(day, { type: 'NightStarted', night: 3 });
  const distance = (a: string, b: string) => {
    const i = s.seating.indexOf(a),
      j = s.seating.indexOf(b);
    return Math.min((j + 11 - i) % 11, (i + 11 - j) % 11);
  };
  for (const dead of [[], ['ben'], ['eve'], ['ben', 'eve']]) {
    const live = ['ben', 'eve'].filter((id) => !dead.includes(id));
    const expected = Math.min(
      ...(live.length ? live : dead).flatMap((d) => ['dan', 'hal'].map((m) => distance(d, m))),
    );
    assert.equal(number(apply(s, ...dead.map(die)), 'clockmaker', 'ann').truth, expected);
    clocks++;
  }
}
console.log({ clocks });

// Independent walk of the actual seat order. Keep dead Townsfolk, skip the Traveller.
const townsfolk = new Set(['ann', 'ben', 'cat', 'gus', 'ivy', 'jo']);
function neighbours(s: GameState, id: string) {
  const ring = s.seating,
    i = ring.indexOf(id);
  const rotated = [...ring.slice(i + 1), ...ring.slice(0, i)].filter((p) => townsfolk.has(p));
  return [rotated[0]!, rotated.at(-1)!].sort();
}
function* moves(s: GameState) {
  const choices = pairs(s.seating);
  for (const first of choices)
    for (const second of choices) {
      yield apply(s, {
        type: 'MatronChose',
        matronId: 'lou',
        pairs: [first, second],
        worked: true,
      });
    }
}
const table = (eve: string) => game({ Eve: eve }, [], [['Lou', 'matron', 'good']]);
let dashii = 0,
  vig = 0,
  outcomes = 0;
for (const s of moves(dawn(apply(table('nodashii'), die('gus'))))) {
  const actual = s.seating.filter((id) =>
    remindersOn(s, id).some((r) => r.sourceCharacterId === 'nodashii'),
  );
  assert.deepEqual(actual.sort(), neighbours(s, 'eve'), s.seating.join(','));
  dashii++;
}
console.log({ dashii });
function checkPoison(s: GameState, original: Record<string, string>, depth = 0) {
  const move = movedPoison(s);
  if (move) {
    assert(depth < 2);
    const expected = neighbours(s, move.minionId);
    assert.deepEqual([...move.options].sort(), expected);
    assert(!expected.includes(original[move.minionId]!));
    for (const id of expected)
      checkPoison(apply(s, ...movePoison(s, id, newId)), original, depth + 1);
    return;
  }
  const links = (t: GameState) =>
    t.seating.flatMap((p) => remindersOn(t, p).filter((r) => r.linkedMinionId));
  const both = links(s);
  assert.equal(both.length, 2);
  for (const [id, previous] of Object.entries(original)) {
    const eligible = neighbours(s, id);
    const linked = both.find((r) => r.linkedMinionId === id);
    assert(linked && eligible.includes(linked.playerId));
    if (eligible.includes(previous)) assert.equal(linked.playerId, previous);
  }
  assert.deepEqual(
    links(apply(s, change('dan', 'mutant'))).map((r) => r.linkedMinionId),
    ['hal'],
  );
  assert.equal(links(apply(s, die('eve'))).length, 0);
  outcomes++;
}
for (const dan of ['cat', 'gus'])
  for (const hal of ['gus', 'ivy']) {
    const first = choose(table('vigormortis'), 'vigormortis', ['dan'], null, { vigormortis: dan });
    const both = choose(next(first), 'vigormortis', ['hal'], null, { vigormortis: hal });
    for (const s of moves(dawn(both))) {
      checkPoison(s, { dan, hal });
      vig++;
    }
  }
console.log({ vig, outcomes });
// Two independent sources. Vary partner overlap, which members died, what
// still works and whether two people meet together or get separate Tor cards.
// Construct states directly so the expected result never depends on the planner.
const partners = ['ann', 'ben', 'cat', 'fin', 'gus', 'ivy', 'jo'];
const states = ['active', 'poisoned', 'dead', 'restored'] as const;
type Condition = (typeof states)[number];
function effects(id: string, condition: Condition): GameEvent[] {
  switch (condition) {
    case 'poisoned':
      return [mark(id, 'Poisoned', 'poisoner')];
    case 'dead':
      return [die(id)];
    case 'restored':
      return [die(id), mark(id, 'Has Ability', 'bonecollector', 'max')];
    case 'active':
      return [];
  }
}
let twinCases = 0;
for (const tor of [false, true]) {
  const base = apply(
    game(
      { Hal: 'eviltwin' },
      tor ? [extra('tor')] : [],
      [
        ['Lou', 'apprentice', 'evil'],
        ['Max', 'bonecollector', 'good'],
      ],
      1,
    ),
    { type: 'AbilityGained', playerId: 'lou', characterId: 'eviltwin', cause: 'apprentice' },
  );
  for (const a of partners)
    for (const b of partners) {
      const paired = apply(
        base,
        { type: 'TwinChosen', ownerId: 'hal', playerId: a },
        { type: 'TwinChosen', ownerId: 'lou', playerId: b },
      );
      for (const dead of a === b ? [[], [a]] : [[], [a], [b], [a, b]]) {
        const after = apply(paired, ...dead.map(die));
        for (const x of states)
          for (const y of states) {
            const s = apply(after, ...effects('hal', x), ...effects('lou', y));
            const why = JSON.stringify({ tor, a, b, dead, x, y });
            const sources = [
              ['hal', a, x],
              ['lou', b, y],
            ] as const;
            const fatal = sources
              .filter(([, , status]) => status === 'active' || status === 'restored')
              .map(([, id]) => id);
            for (const id of partners)
              assert.equal(
                executionWin(s, id, !dead.includes(id))?.winner,
                fatal.includes(id) ? 'evil' : undefined,
                why + ' executed ' + id,
              );
            const block = sources.some(
              ([, partner, status]) => status === 'active' && !dead.includes(partner),
            );
            assert.equal(
              detectWin(apply(s, die('eve')))?.winner,
              block ? undefined : 'good',
              why + ' Demon died',
            );
            const meetings = plan(s).filter((t) => t.characterId === 'eviltwin');
            const expected = sources.flatMap(([id, partner, status]) =>
              status === 'dead'
                ? []
                : tor
                  ? [id + '/' + partner, partner + '/' + id]
                  : [id + '/' + partner],
            );
            assert.equal(
              new Set(meetings.map((t) => t.id)).size,
              expected.length,
              why + ' unique turns',
            );
            assert.deepEqual(
              meetings
                .map((t) =>
                  tor ? t.actorIds[0] + '/' + t.otherTwin?.playerId : t.actorIds.join('/'),
                )
                .sort(),
              expected.sort(),
              why + ' recipients',
            );
            twinCases++;
          }
      }
    }
}
console.log({ twinCases });
