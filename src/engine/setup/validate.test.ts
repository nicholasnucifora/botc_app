import { describe, expect, it } from 'vitest';
import { TROUBLE_BREWING } from '../../data/scripts';
import type { GameEvent } from '../model/events';
import { buildGame, type SeatSpec } from '../testing/builders';
import type { SetupIssue } from './issues';
import { hasBlockingIssues, validateSetup } from './validate';

/** A legal 7-player game: 5 Townsfolk, 0 Outsiders, 1 Minion, 1 Demon. */
const SEVEN: SeatSpec[] = [
  ['Zoe', 'imp'],
  ['Alex', 'poisoner'],
  ['Steve', 'fortuneteller'],
  ['Mia', 'chef'],
  ['Ben', 'washerwoman'],
  ['Sam', 'monk'],
  ['Priya', 'empath'],
];
const READY: GameEvent[] = [
  { type: 'RedHerringSet', playerId: 'mia' },
  { type: 'BluffsSet', characterIds: ['soldier', 'mayor', 'saint'] },
  {
    type: 'StartingInfoSet',
    characterId: 'washerwoman',
    shownCharacterId: 'chef',
    playerIds: ['mia', 'zoe'],
  },
];

function issuesFor(seats: SeatSpec[], events: GameEvent[] = READY): SetupIssue[] {
  return validateSetup(buildGame(seats, events), TROUBLE_BREWING);
}
const messages = (issues: SetupIssue[], severity?: 'error' | 'warning') =>
  issues.filter((i) => !severity || i.severity === severity).map((i) => i.message);
const replaceSeat = (seats: SeatSpec[], name: string, spec: SeatSpec) =>
  seats.map((s) => (s[0] === name ? spec : s));

describe('validateSetup', () => {
  it('accepts a legal game with no issues', () => {
    expect(issuesFor(SEVEN)).toEqual([]);
  });

  describe('players and characters', () => {
    it('requires a character for everyone', () => {
      const issues = issuesFor(replaceSeat(SEVEN, 'Sam', ['Sam', '']));
      expect(hasBlockingIssues(issues)).toBe(true);
      expect(messages(issues).join()).toContain('no character yet: Sam');
    });

    it('flags empty seats', () => {
      const state = buildGame(SEVEN, [
        ...READY,
        { type: 'SeatsArranged', seats: [...buildGame(SEVEN).seating, null] },
      ]);
      const issues = validateSetup(state, TROUBLE_BREWING);
      expect(messages(issues, 'error')).toContain(
        'Seat 8 is empty. Choose who sits there, or remove the seat.',
      );
    });

    it('requires 5–15 non-Traveller players', () => {
      const issues = issuesFor(SEVEN.slice(0, 4), []);
      expect(messages(issues, 'error').join()).toContain('needs 5–15 players');
    });

    it('does not count Travellers towards the player count', () => {
      const withTraveller: SeatSpec[] = [...SEVEN, ['Tom', 'gunslinger', 'evil']];
      expect(issuesFor(withTraveller)).toEqual([]);
    });

    it('requires a Traveller alignment', () => {
      const issues = issuesFor([...SEVEN, ['Tom', 'gunslinger']]);
      expect(messages(issues, 'error').join()).toContain('choose whether they');
    });

    it('rejects duplicate characters', () => {
      const issues = issuesFor(replaceSeat(SEVEN, 'Sam', ['Sam', 'chef']));
      expect(messages(issues, 'error').join()).toContain('Chef is given to 2 players');
    });

    it('rejects characters that are not on the script', () => {
      const issues = issuesFor(replaceSeat(SEVEN, 'Sam', ['Sam', 'grandmother']));
      expect(messages(issues, 'error').join()).toContain("isn't on Trouble Brewing");
    });

    it('checks the character counts', () => {
      // 7 players need 0 Outsiders; swapping the Monk for the Saint breaks that.
      const issues = issuesFor(replaceSeat(SEVEN, 'Sam', ['Sam', 'saint']));
      expect(messages(issues, 'error')).toContain(
        "Character counts don't match 7 players: Townsfolk 4, should be 5; Outsiders 1, should be 0.",
      );
    });

    it('applies the Baron: +2 Outsiders, −2 Townsfolk', () => {
      const baronGame: SeatSpec[] = [
        ['Zoe', 'imp'],
        ['Alex', 'baron'],
        ['Steve', 'fortuneteller'],
        ['Mia', 'chef'],
        ['Ben', 'washerwoman'],
        ['Sam', 'saint'],
        ['Priya', 'recluse'],
      ];
      const baronReady: GameEvent[] = [
        READY[0]!,
        { type: 'BluffsSet', characterIds: ['soldier', 'mayor', 'butler'] },
        READY[2]!,
      ];
      expect(issuesFor(baronGame, baronReady)).toEqual([]);
      const issues = issuesFor(replaceSeat(baronGame, 'Priya', ['Priya', 'empath']), baronReady);
      expect(messages(issues, 'error').join()).toContain('with Baron');
    });

    it('warns about duplicate names', () => {
      const issues = issuesFor(replaceSeat(SEVEN, 'Sam', ['mia', 'monk']));
      expect(messages(issues, 'warning').join()).toContain('Two players share a name');
    });
  });

  describe('the Drunk', () => {
    const withDrunk = (believed?: string): SeatSpec[] => [
      ...replaceSeat(SEVEN, 'Sam', ['Sam', 'drunk', believed]),
    ];
    // 7 players with a Drunk need a Baron to make the Outsider count legal; use 8 players.
    const eight = (believed?: string): SeatSpec[] => [...withDrunk(believed), ['Lee', 'slayer']];

    it('needs a believed Townsfolk', () => {
      expect(messages(issuesFor(eight()), 'error').join()).toContain(
        'choose which Townsfolk they think they are',
      );
    });

    it('believed Townsfolk must not be in play', () => {
      expect(messages(issuesFor(eight('chef')), 'error').join()).toContain(
        'but Mia (seat 4) is the Chef',
      );
    });

    it('accepts a believed Townsfolk that is not in play', () => {
      expect(issuesFor(eight('monk'))).toEqual([]);
    });

    it('believed character must be a Townsfolk', () => {
      expect(messages(issuesFor(eight('saint')), 'error').join()).toContain(
        "must think they're a Townsfolk",
      );
    });
  });

  describe('Fortune Teller red herring', () => {
    it('is required when a real Fortune Teller is in play', () => {
      const issues = issuesFor(SEVEN, READY.slice(1));
      expect(messages(issues, 'error').join()).toContain('red herring');
    });

    it('must be good', () => {
      const issues = issuesFor(SEVEN, [
        { type: 'RedHerringSet', playerId: 'alex' },
        ...READY.slice(1),
      ]);
      expect(messages(issues, 'error').join()).toContain('must be a good player');
    });

    it('may be the Fortune Teller themself', () => {
      expect(
        issuesFor(SEVEN, [{ type: 'RedHerringSet', playerId: 'steve' }, ...READY.slice(1)]),
      ).toEqual([]);
    });

    it('is optional when only the Drunk thinks they are the Fortune Teller', () => {
      const seats: SeatSpec[] = [
        ...replaceSeat(SEVEN, 'Steve', ['Steve', 'drunk', 'fortuneteller']),
        ['Lee', 'slayer'],
      ];
      expect(issuesFor(seats, READY.slice(1))).toEqual([]);
    });
  });

  describe('Demon bluffs', () => {
    it('needs exactly 3 at 7+ players', () => {
      const issues = issuesFor(SEVEN, [READY[0]!, READY[2]!]);
      expect(messages(issues, 'error').join()).toContain('Choose 3 Demon bluffs');
    });

    it('must not be in play', () => {
      const issues = issuesFor(SEVEN, [
        READY[0]!,
        { type: 'BluffsSet', characterIds: ['soldier', 'chef', 'saint'] },
        READY[2]!,
      ]);
      expect(messages(issues, 'error').join()).toContain('Chef is in play');
    });

    it('must be good', () => {
      const issues = issuesFor(SEVEN, [
        READY[0]!,
        { type: 'BluffsSet', characterIds: ['soldier', 'baron', 'saint'] },
        READY[2]!,
      ]);
      expect(messages(issues, 'error').join()).toContain('must be good characters');
    });

    it("warns when a bluff is the Drunk's believed character", () => {
      const seats: SeatSpec[] = [
        ...replaceSeat(SEVEN, 'Sam', ['Sam', 'drunk', 'soldier']),
        ['Lee', 'slayer'],
      ];
      const issues = issuesFor(seats);
      expect(hasBlockingIssues(issues)).toBe(false);
      expect(messages(issues, 'warning').join()).toContain('will clash with their claim');
    });

    it('are not needed with 5–6 players', () => {
      const five: SeatSpec[] = [
        ['Zoe', 'imp'],
        ['Alex', 'poisoner'],
        ['Mia', 'chef'],
        ['Ben', 'washerwoman'],
        ['Priya', 'empath'],
      ];
      expect(issuesFor(five, [READY[2]!])).toEqual([]);
    });
  });

  describe('Washerwoman / Librarian / Investigator info', () => {
    const info = (
      characterId: string,
      shownCharacterId: string | null,
      playerIds: string[],
    ): GameEvent => ({ type: 'StartingInfoSet', characterId, shownCharacterId, playerIds });

    it("isn't needed at setup: it's chosen at their night step", () => {
      const issues = issuesFor(SEVEN, READY.slice(0, 2));
      expect(hasBlockingIssues(issues)).toBe(false);
      expect(issues.some((i) => i.topic === 'washerwoman')).toBe(false);
    });

    it('can be picked in either order: nothing is flagged until it is complete', () => {
      const playersFirst = issuesFor(SEVEN, [
        ...READY.slice(0, 2),
        {
          type: 'StartingInfoSet',
          characterId: 'washerwoman',
          shownCharacterId: null,
          playerIds: ['sam'],
        },
      ]);
      expect(playersFirst.some((i) => i.topic === 'washerwoman')).toBe(false);
    });

    it('rejects false info for a sober Washerwoman', () => {
      const issues = issuesFor(SEVEN, [
        ...READY.slice(0, 2),
        info('washerwoman', 'chef', ['sam', 'zoe']),
      ]);
      expect(messages(issues, 'error').join()).toContain(
        'Neither Sam (seat 6) nor Zoe (seat 1) is the Chef',
      );
    });

    it('requires a Townsfolk to be shown to the Washerwoman', () => {
      const issues = issuesFor(SEVEN, [
        ...READY.slice(0, 2),
        info('washerwoman', 'imp', ['zoe', 'mia']),
      ]);
      expect(messages(issues, 'error').join()).toContain('must be a Townsfolk');
    });

    it('requires 2 different players', () => {
      const issues = issuesFor(SEVEN, [
        ...READY.slice(0, 2),
        info('washerwoman', 'chef', ['mia', 'mia']),
      ]);
      expect(messages(issues, 'error').join()).toContain('exactly 2 different players');
    });

    it('lets the Spy register as the Townsfolk (warning, your call)', () => {
      const seats = replaceSeat(SEVEN, 'Alex', ['Alex', 'spy']);
      const issues = issuesFor(seats, [
        ...READY.slice(0, 2),
        info('washerwoman', 'mayor', ['alex', 'zoe']),
      ]);
      expect(hasBlockingIssues(issues)).toBe(false);
      expect(messages(issues, 'warning').join()).toContain('might register as one');
    });

    it('warns when one of the 2 players is a Traveller (it gives the other away)', () => {
      const seats: SeatSpec[] = [...SEVEN, ['Josh', 'gunslinger', 'good']];
      const issues = issuesFor(seats, [
        ...READY.slice(0, 2),
        info('washerwoman', 'chef', ['mia', 'josh']),
      ]);
      expect(hasBlockingIssues(issues)).toBe(false);
      expect(messages(issues, 'warning')).toContain(
        "Josh (seat 8) is a Traveller, so they can't be the Chef: this tells the Washerwoman it's Mia (seat 4).",
      );
    });

    it('accepts any info for a Drunk who thinks they are the Washerwoman', () => {
      const seats: SeatSpec[] = [
        ...replaceSeat(SEVEN, 'Ben', ['Ben', 'drunk', 'washerwoman']),
        ['Lee', 'slayer'],
      ];
      expect(
        issuesFor(seats, [...READY.slice(0, 2), info('washerwoman', 'mayor', ['sam', 'zoe'])]),
      ).toEqual([]);
    });

    const librarianGame: SeatSpec[] = [
      ['Zoe', 'imp'],
      ['Alex', 'poisoner'],
      ['Steve', 'fortuneteller'],
      ['Mia', 'chef'],
      ['Ben', 'librarian'],
      ['Sam', 'drunk', 'monk'],
      ['Priya', 'empath'],
      ['Lee', 'slayer'],
    ];
    const librarianReady = READY.slice(0, 2);

    it('Librarian sees the Drunk as the Drunk', () => {
      expect(
        issuesFor(librarianGame, [...librarianReady, info('librarian', 'drunk', ['sam', 'zoe'])]),
      ).toEqual([]);
      const issues = issuesFor(librarianGame, [
        ...librarianReady,
        info('librarian', 'drunk', ['mia', 'zoe']),
      ]);
      expect(messages(issues, 'error').join()).toContain('is the Drunk');
    });

    it('Librarian can only be told 0 when no Outsiders are in play', () => {
      const issues = issuesFor(librarianGame, [...librarianReady, info('librarian', null, [])]);
      expect(messages(issues, 'error').join()).toContain("can't be told 0");
      const noOutsiders = replaceSeat(SEVEN, 'Ben', ['Ben', 'librarian']);
      expect(issuesFor(noOutsiders, [...librarianReady, info('librarian', null, [])])).toEqual([]);
    });

    it('Investigator can be shown the Recluse as a Minion (warning, your call)', () => {
      const seats: SeatSpec[] = [
        ['Zoe', 'imp'],
        ['Alex', 'poisoner'],
        ['Steve', 'fortuneteller'],
        ['Mia', 'chef'],
        ['Ben', 'investigator'],
        ['Sam', 'recluse'],
        ['Priya', 'empath'],
        ['Lee', 'slayer'],
      ];
      const issues = issuesFor(seats, [
        ...librarianReady,
        info('investigator', 'baron', ['sam', 'mia']),
      ]);
      expect(hasBlockingIssues(issues)).toBe(false);
      expect(messages(issues, 'warning').join()).toContain('Sam (seat 6) (Recluse) might register');
    });
  });
});
