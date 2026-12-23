import { describe, expect, it } from 'vitest';
import { apply } from '../testing/builders';
import { dawn, die, game, mark } from '../testing/snv';
import { canVote, ghostVoteUsed, theBlock, voteCount, votesWeighted } from './nominations';
import { voteTargets } from './votes';

const nomination = (nominationId = 'a') =>
  ({
    type: 'NominationMade',
    nominationId,
    nominatorId: 'cat',
    nomineeId: nominationId === 'a' ? 'ben' : 'dan',
  }) as const;
const hand = (voterId: string, voted = true, fixedRound = true) =>
  ({
    type: 'VoteRecorded',
    nominationId: 'a',
    voterId,
    voted,
    ...(fixedRound ? { fixedRound: true as const } : {}),
  }) as const;
const join = (characterId: string) =>
  [
    { type: 'PlayerSeated', playerId: 'max', name: 'Max', seatIndex: 2 },
    { type: 'CharacterAssigned', playerId: 'max', characterId },
    { type: 'TravellerAlignmentSet', playerId: 'max', alignment: 'good' },
  ] as const;
const leave = { type: 'TravellerLeft', playerId: 'max' } as const;
const day = () => apply(dawn(game()), { type: 'NominationsOpened' }, nomination());

describe('A change of players during a count', () => {
  it('includes a Traveller before the first hand, waits until the next nomination after that', () => {
    const early = apply(day(), ...join('matron'), hand('ben'));
    expect(early.nominations[0]?.votesNeeded).toBe(6);
    expect(canVote(early, early.nominations[0]!, 'max')).toBe(true);
    const late = apply(
      day(),
      hand('ann'),
      ...join('matron'),
      hand('ann', false),
      hand('ann'),
      hand('ben'),
      hand('cat'),
      hand('dan'),
      hand('eve'),
    );
    const round = late.nominations[0]!;
    expect(theBlock(late, 2)).toEqual({ nomineeId: 'ben', votes: 5 });
    expect(voteTargets(late, null, round)).toMatchObject({ alive: 10, needed: 5 });
    expect(canVote(late, round, 'max')).toBe(false);
    expect(() => apply(late, hand('max'))).toThrow(/cannot vote/);
    const more = apply(late, nomination('b'));
    expect(canVote(more, more.nominations[1]!, 'max')).toBe(true);
    expect(voteTargets(more, theBlock(more, 2))).toMatchObject({ needed: 6, tie: null });
  });
  it('keeps a departed hand and does not turn five of eleven into enough after a correction', () => {
    const s = apply(
      day(),
      ...join('matron'),
      hand('max'),
      hand('eve'),
      hand('ann'),
      hand('cat'),
      hand('dan'),
      leave,
      nomination('b'),
      hand('eve', false),
      hand('eve'),
    );
    expect(s.nominations[0]?.voterIds).toContain('max');
    expect(s.nominations[0]?.demonVoterIds).toEqual(['eve']);
    expect(theBlock(s, 2)).toBeNull();
    expect(s.nominations[1]?.votesNeeded).toBe(5);
  });
  it('keeps the original dead vote rules in both directions when the Voudon changes', () => {
    const ordinary = apply(day(), die('jo'), hand('ann'), ...join('voudon'), hand('jo'));
    expect(ghostVoteUsed(ordinary, 'jo')).toBe(true);
    expect(canVote(ordinary, ordinary.nominations[0]!, 'ben')).toBe(true);
    expect(canVote(ordinary, null, 'ben')).toBe(false);
    expect(voteTargets(ordinary, null)).toBeNull();
    const special = apply(
      day(),
      die('jo'),
      ...join('voudon'),
      hand('jo'),
      leave,
      hand('jo', false),
      hand('jo'),
    );
    expect(ghostVoteUsed(special, 'jo')).toBe(false);
    expect(canVote(special, special.nominations[0]!, 'ann')).toBe(false);
    expect(voteTargets(special, null, special.nominations[0]!)).toBeNull();
    expect(theBlock(special, 2)).toEqual({ nomineeId: 'ben', votes: 1 });
    expect(canVote(special, null, 'ann')).toBe(true);
  });
  it('retains the original hand weight on correction and conceals it through departure', () => {
    const s = apply(
      day(),
      ...join('bureaucrat'),
      mark('ann', '3 Votes', 'bureaucrat', 'max'),
      hand('ann'),
      leave,
      hand('ann', false),
      hand('ann'),
    );
    expect(voteCount(s, s.nominations[0]!)).toBe(3);
    expect(votesWeighted(s, s.nominations[0]!)).toBe(true);
    expect(votesWeighted(s)).toBe(false);
  });
  it('replays old free votes and old thresholds exactly as counted', () => {
    const legacy = apply(
      day(),
      die('jo'),
      hand('ann', true, false),
      ...join('voudon'),
      hand('jo', true, false),
    );
    expect(legacy.nominations[0]?.votesNeeded).toBe(1);
    expect(ghostVoteUsed(legacy, 'jo')).toBe(false);
  });
});
