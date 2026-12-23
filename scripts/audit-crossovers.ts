// npx tsx scripts/audit-crossovers.ts
// Check table changes independently of the random game runner, including rare synthetic states.
import assert from 'node:assert/strict';
import { BAD_MOON_RISING, SECTS_AND_VIOLETS, TROUBLE_BREWING } from '../src/data/scripts';
import type { GameEvent } from '../src/engine/model/events';
import { seatEvents, until, apply } from '../src/engine/testing/builders';
import { extra, die, done, game, plan, mark, next } from '../src/engine/testing/snv';
import { replay } from '../src/engine/reducer';
import { canVote, ghostVoteUsed, theBlock, voteCount } from '../src/engine/day/nominations';
import { voteTargets } from '../src/engine/day/votes';
import { asSeenBy, dawnChanges } from '../src/engine/selectors/life';
import { resurrect } from '../src/engine/characters/bmr/townsfolk';
import { infoKeyFor } from '../src/engine/characters/tb/oneOfTwo';

let counts = 0;
const people = ['ann', 'ben', 'cat', 'dan', 'eve', 'fin', 'gus', 'hal', 'ivy'];
const nominate = (nominationId: string): GameEvent => ({
  type: 'NominationMade',
  nominationId,
  nominatorId: 'ben',
  nomineeId: nominationId === 'a' ? 'ann' : 'eve',
});
const hand = (voterId: string, voted = true): GameEvent => ({
  type: 'VoteRecorded',
  nominationId: 'a',
  voterId,
  voted,
  fixedRound: true,
});
for (const script of [TROUBLE_BREWING, BAD_MOON_RISING, SECTS_AND_VIOLETS]) {
  const extended: GameEvent[] =
    script === SECTS_AND_VIOLETS
      ? []
      : [
          extra('bootlegger'),
          {
            type: 'BootleggerSet',
            choices: { characterIds: ['flowergirl', 'towncrier'], rules: [] },
          },
        ];
  const roles =
    script === TROUBLE_BREWING
      ? ['empath', 'monk', 'imp', 'poisoner', 'washerwoman', 'virgin', 'chef']
      : script === BAD_MOON_RISING
        ? ['sailor', 'professor', 'shabaloth', 'assassin', 'gossip', 'fool', 'innkeeper']
        : ['sage', 'dreamer', 'vigormortis', 'witch', 'juggler', 'seamstress', 'oracle'];
  roles.unshift('flowergirl', 'towncrier');
  const table = [
    ...seatEvents(
      people.map((id, i) => [id, roles[i]!]),
      script.id,
    ),
    ...extended,
    ...until({ kind: 'day', day: 1 }),
    { type: 'NominationsOpened' } as const,
  ];
  for (const leaving of [false, true])
    for (const traveller of ['matron', 'voudon', 'bureaucrat', 'thief', 'beggar'])
      for (const dead of [0, 1, 2]) {
        const arrive: GameEvent[] = [
          { type: 'PlayerSeated', playerId: 'max', name: 'Max', seatIndex: 3 },
          { type: 'CharacterAssigned', playerId: 'max', characterId: traveller },
          { type: 'TravellerAlignmentSet', playerId: 'max', alignment: 'evil' },
        ];
        if (traveller === 'bureaucrat' || traveller === 'thief')
          arrive.push(
            mark('cat', traveller === 'thief' ? 'Negative Vote' : '3 Votes', traveller, 'max'),
          );
        const deadIds = people.slice(people.length - dead);
        const base = [...table, ...deadIds.map(die), ...(leaving ? arrive : []), nominate('a')];
        const transition: GameEvent[] = leaving
          ? [{ type: 'TravellerLeft', playerId: 'max' }]
          : arrive;
        for (let split = 0; split <= people.length; split++)
          for (const order of [people, [...people].reverse()]) {
            const present = leaving === split > 0;
            const special = present && traveller === 'voudon';
            const voters = special ? [...deadIds, 'max'] : order;
            if (split > voters.length) continue;
            for (let end = Math.max(1, split); end <= voters.length; end++) {
              const events = [
                ...base,
                ...voters.slice(0, split).map((id) => hand(id)),
                ...transition,
                ...voters
                  .slice(split, end)
                  .filter((id) => !leaving || id !== 'max')
                  .map((id) => hand(id)),
              ];
              const why = [
                script.id,
                leaving ? 'leave' : 'join',
                traveller,
                dead,
                split,
                end,
                order[0],
              ].join(' ');
              const first = replay(events);
              const before = first.nominations[0]!;
              const min = special ? 1 : Math.ceil((people.length - dead + Number(present)) / 2);
              assert.equal(before.votesNeeded, min, why);
              const expected =
                before.voterIds.length +
                (before.voterIds.includes('cat') && leaving === split > order.indexOf('cat')
                  ? traveller === 'thief'
                    ? -2
                    : traveller === 'bureaucrat'
                      ? 2
                      : 0
                  : 0);
              assert.equal(voteCount(first, before), expected, why);
              assert.equal(theBlock(first, 1)?.votes, expected >= min ? expected : undefined, why);
              assert.equal(
                canVote(first, before, 'max'),
                !leaving && present && traveller !== 'beggar',
                why,
              );
              for (const id of deadIds)
                assert.equal(
                  ghostVoteUsed(first, id),
                  !special && before.voterIds.includes(id),
                  why,
                );
              const edit = before.voterIds.find((id) => id !== 'max');
              if (edit) {
                const edits = [nominate('b'), hand(edit, false), hand(edit)];
                const corrected = apply(first, ...edits);
                const round = corrected.nominations[0]!;
                assert.equal(round.votesNeeded, min, why);
                assert.equal(voteCount(corrected, round), expected, why);
                assert.equal(voteTargets(corrected, null, round) === null, special, why);
                assert.equal(
                  voteTargets(corrected, null) === null,
                  !leaving && traveller === 'voudon',
                  why,
                );
                assert.equal(
                  round.demonVoterIds.includes('eve'),
                  before.voterIds.includes('eve'),
                  why,
                );
                assert.deepEqual(
                  replay([...events, ...edits]).nominations,
                  corrected.nominations,
                  why,
                );
              }
              counts++;
            }
          }
      }
}
console.log({ counts });

const immediate = ['washerwoman', 'librarian', 'investigator', 'chef', 'grandmother', 'clockmaker'];
const earlier = [
  'snakecharmer',
  'gambler',
  'innkeeper',
  'monk',
  'sailor',
  'exorcist',
  'philosopher',
];
const later = [
  'dreamer',
  'oracle',
  'mathematician',
  'empath',
  'fortuneteller',
  'flowergirl',
  'towncrier',
  'chambermaid',
  'seamstress',
];
let returns = 0;
for (const role of [...immediate, ...earlier, ...later])
  for (const duplicate of [true, false])
    for (const cause of ['shabaloth', 'professor']) {
      const extras = [
        ...new Set(
          [role, 'shabaloth', 'professor'].filter(
            (id) => !SECTS_AND_VIOLETS.characterIds.includes(id),
          ),
        ),
      ];
      const sheet: GameEvent[] = [
        extra('bootlegger'),
        { type: 'BootleggerSet', choices: { characterIds: extras, rules: [] } },
        ...(duplicate ? [extra('pope')] : []),
      ];
      const base = game(
        {
          Ann: role,
          Ben: 'sage',
          Cat: 'artist',
          Eve: 'shabaloth',
          Fin: 'professor',
          Gus: duplicate ? role : 'savant',
          Ivy: 'juggler',
          Jo: 'mutant',
        },
        sheet,
      );
      for (const beganDead of [true, false])
        for (let lives = 1; lives <= 5; lives++)
          for (let mask = 0; mask < (immediate.includes(role) ? 2 ** (lives - 1) : 1); mask++) {
            const why = [role, cause, duplicate, beganDead, lives, mask].join(' ');
            let s = beganDead ? next(apply(base, die('ann'))) : base;
            const night = beganDead ? 3 : 2;
            for (let i = 0; i < lives; i++) {
              if (s.players.ann!.alive) s = apply(s, die('ann'));
              s = apply(s, ...resurrect(s, 'ann', cause));
              const turns = plan(s).filter(
                (t) =>
                  t.kind === 'character' &&
                  t.actorIds.includes('ann') &&
                  !s.completedSteps.some((c) => c.night === night && c.stepId === t.id),
              );
              assert.equal(turns.length, earlier.includes(role) ? 0 : 1, why);
              if (immediate.includes(role)) {
                assert.equal(turns[0]?.first, true, why);
                if (['washerwoman', 'librarian', 'investigator'].includes(role)) {
                  assert.equal(s.startingInfo[infoKeyFor(s.players.ann!, role)], undefined, why);
                  s = apply(s, {
                    type: 'StartingInfoSet',
                    playerId: 'ann',
                    characterId: role,
                    shownCharacterId: 'sage',
                    playerIds: ['ben', 'cat'],
                  });
                }
                if (mask & (1 << i)) s = done(s, turns[0]!.id, { kind: 'done' });
              }
            }
            assert.deepEqual(dawnChanges(s, night).back, beganDead ? ['ann'] : [], why);
            assert.equal(asSeenBy(s, 'ben').players.ann!.alive, !beganDead, why);
            assert.deepEqual(
              dawnChanges(apply(s, die('ann')), night).died,
              beganDead ? [] : ['ann'],
              why,
            );
            const tomorrow = plan(next(s)).filter(
              (t) => t.actorIds.includes('ann') && t.characterId === role,
            );
            assert.equal(tomorrow.length, immediate.includes(role) ? 0 : 1, why + ' next night');
            returns++;
          }
    }
console.log({ returns });
