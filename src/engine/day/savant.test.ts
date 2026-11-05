import { describe, expect, it } from 'vitest';
import type { GameEvent, StepResult } from '../model/events';
import type { GameState } from '../model/state';
import { apply, buildGame, until } from '../testing/builders';
import {
  nextSavantIdea,
  savantIdeas,
  savantRule,
  savantStrengthFor,
  seededRandom,
  type SavantIdea,
} from './savant';

/*
 * Clockwise, and round to the start:
 *   Ann Savant, Ben Dreamer, Cat Witch, Dan Vortox, Eve Klutz, Fin Oracle, Gus Clockmaker,
 *   Hal Sage, Ida Cerenovus, Jo Mutant
 * Evil: Cat, Dan, Ida.
 */
const SEATS: Array<[string, string]> = [
  ['Ann', 'savant'],
  ['Ben', 'dreamer'],
  ['Cat', 'witch'],
  ['Dan', 'vortox'],
  ['Eve', 'klutz'],
  ['Fin', 'oracle'],
  ['Gus', 'clockmaker'],
  ['Hal', 'sage'],
  ['Ida', 'cerenovus'],
  ['Jo', 'mutant'],
];
const game = (...extra: GameEvent[]) =>
  buildGame(SEATS, [...until({ kind: 'day', day: 1 }), ...extra], 'sects-and-violets');

/** Everything that comes up over many tries, as text. */
function allIdeas(state: GameState, savantId = 'ann'): SavantIdea[] {
  const seen = new Map<string, SavantIdea>();
  for (let seed = 1; seed <= 300; seed++) {
    for (const idea of savantIdeas(state, savantId, { random: seededRandom(seed) })) {
      seen.set(`${idea.truth}:${idea.text}`, idea);
    }
  }
  return [...seen.values()];
}
const texts = (ideas: readonly SavantIdea[], truth: boolean) =>
  ideas.filter((i) => i.truth === truth).map((i) => i.text);

const EVIL = new Set(['Cat', 'Dan', 'Ida']);
const names = (text: string): string[] =>
  text.match(/\b(Ann|Ben|Cat|Dan|Eve|Fin|Gus|Hal|Ida|Jo)\b/g) ?? [];

describe('Savant statements (worked out from the grimoire)', () => {
  const ideas = allIdeas(game());
  const yes = texts(ideas, true);
  const no = texts(ideas, false);

  it('never says the same thing is both true and false', () => {
    expect(yes.filter((text) => no.includes(text))).toEqual([]);
  });

  it('counts lines and pairs round the circle, wrapping past seat 1', () => {
    // Fin, Gus, Hal in a row; Ann and Ben in a row, past Jo the Outsider.
    expect(yes).toContain('The longest unbroken line of Townsfolk is 3 players long.');
    expect(no).toContain('The longest unbroken line of Townsfolk is 2 players long.');
    expect(no).not.toContain('The longest unbroken line of Townsfolk is 3 players long.');
    expect(yes).toContain('Exactly 3 pairs of Townsfolk are sitting next to each other.');
    // Good players: Jo, Ann, Ben wrap round the circle. Eve, Fin, Gus, Hal is longer.
    expect(yes).toContain('The longest unbroken line of good players is 4 players long.');
    expect(yes).toContain('You are not sitting in the longest unbroken line of Townsfolk.');
    expect(no).toContain('You are sitting in the longest unbroken line of Townsfolk.');
  });

  it('knows who sits next to whom, and works out neighbours for the Savant', () => {
    expect(yes).toContain('Two evil players are sitting next to each other.');
    expect(no).toContain('No two evil players are sitting next to each other.');
    expect(yes).toContain('The Minions are not sitting next to each other.');
    // Ann's neighbours are Jo and Ben, both good.
    expect(yes).toContain('Your neighbours are the same alignment.');
    expect(yes).toContain('Both of your neighbours are good.');
    expect(no).toContain('You have an evil neighbour.');
    expect(yes).toContain('Exactly 1 of your neighbours is a Townsfolk.');
    // Dan the Demon sits between Cat and Eve (an Outsider).
    expect(yes).toContain('The Demon is sitting next to an Outsider.');
    expect(no).toContain('The Demon is not sitting next to an Outsider.');
    expect(yes).toContain('The Demon is not sitting next to any Townsfolk.');
    // Jo has a Minion next to them (Ida); Eve doesn't.
    expect(yes).toContain('Exactly 1 Outsider has a Minion next to them.');
    expect(yes).toContain('No Outsider has Townsfolk on both sides.');
    // Going clockwise from Ann, Cat is 2 away; going the other way, Ida is 2 away too: no line.
    expect([...yes, ...no].some((t) => t.startsWith('Your nearest evil player'))).toBe(false);
  });

  it('checks characters in play, naming quiet ones', () => {
    expect(yes).toContain('The Sage is in play.');
    expect(no).toContain('The Sage is not in play.');
    expect(yes).toContain('The Philosopher is not in play.');
    expect(yes).toContain('The Witch is in play.');
    expect(yes).toContain('The Fang Gu is not in play.');
    expect(no).toContain('The Vortox is not in play.');
    expect(
      yes.some((t) => /^Exactly 1 of the (Sage|Snake Charmer|Philosopher|Seamstress), /.test(t)),
    ).toBe(true);
    expect(yes).toContain(
      'Exactly 2 characters that learn a number are in play (Clockmaker, Mathematician, Oracle, Juggler).',
    );
    const droison = '(No Dashii, Vigormortis, Sweetheart, Snake Charmer, Philosopher)';
    expect(yes).toContain(
      `No characters that can make someone drunk or poisoned are in play ${droison}.`,
    );
    expect(no).toContain(
      `Exactly 1 character that can make someone drunk or poisoned is in play ${droison}.`,
    );
  });

  it('gets "one of three" right whoever it names', () => {
    for (const idea of ideas) {
      const match = /^One of (.+) is the (Sage|Mutant)\.$/.exec(idea.text);
      if (!match) continue;
      const holder = match[2] === 'Sage' ? 'Hal' : 'Jo';
      expect(names(match[1]!).includes(holder)).toBe(idea.truth);
    }
    expect(yes.some((t) => /^One of .*Hal.* is the Sage\.$/.test(t))).toBe(true);
    expect(no.some((t) => /^One of .* is the Sage\.$/.test(t) && !t.includes('Hal'))).toBe(true);
  });

  it('gets statements about good and evil right whoever it names', () => {
    const evilAmong = (list: string) => names(list).filter((n) => EVIL.has(n)).length;
    let checked = 0;
    for (const { text, truth } of ideas) {
      let expected: boolean | undefined;
      let match;
      if ((match = /^Exactly 1 of (.+) is evil\.$/.exec(text))) {
        expected = evilAmong(match[1]!) === 1;
      } else if (
        (match = /^There are more evil players among (.+) than among (.+)\.$/.exec(text))
      ) {
        expected = evilAmong(match[1]!) > evilAmong(match[2]!);
      } else if ((match = /^(\w+) and (\w+) are the same alignment\.$/.exec(text))) {
        expected = EVIL.has(match[1]!) === EVIL.has(match[2]!);
      } else if ((match = /^(\w+) and (\w+) are different alignments\.$/.exec(text))) {
        expected = EVIL.has(match[1]!) !== EVIL.has(match[2]!);
      } else if ((match = /^(\w+) is evil\.$/.exec(text))) {
        expected = EVIL.has(match[1]!);
      } else if ((match = /^(\w+) is a Minion\.$/.exec(text))) {
        expected = match[1] === 'Cat' || match[1] === 'Ida';
      } else if ((match = /^One of (.+) is the Demon\.$/.exec(text))) {
        expected = names(match[1]!).includes('Dan');
      } else if ((match = /^Either (\w+) started as the Demon, or \w+ is good\.$/.exec(text))) {
        expected = !EVIL.has(match[1]!) || match[1] === 'Dan';
      } else if ((match = /^Both of (\w+)’s neighbours are good\.$/.exec(text))) {
        expected = !neighbourIsEvil(match[1]!);
      } else if ((match = /^At least one of (\w+)’s neighbours is evil\.$/.exec(text))) {
        expected = neighbourIsEvil(match[1]!);
      }
      if (expected === undefined) continue;
      checked++;
      expect(truth, text).toBe(expected);
    }
    expect(checked).toBeGreaterThan(100);
  });

  it('keeps to what the people who run the Savant most recommend', () => {
    const all = [...yes, ...no];
    // Never names the Demon outright.
    expect(all.filter((t) => /^\w+ is (the|a) Demon\b/.test(t))).toEqual([]);
    // Never the Outsider count, which gives away the Demon's type on S&V.
    expect(all.filter((t) => /Outsiders? in play|Outsider count/.test(t))).toEqual([]);
    // Never public: how many evil players are left on the first day.
    expect(all.filter((t) => /evil players? alive/.test(t))).toEqual([]);
    // Never what another character would learn, or Demon bluffs.
    expect(all.filter((t) => /would (get|learn|see)|bluff/i.test(t))).toEqual([]);
    // Never about their own character.
    expect(all.filter((t) => /\bSavant\b/.test(t))).toEqual([]);
  });

  it('never calls the Demon evil by name: "is evil" statements are only about others', () => {
    expect(yes).not.toContain('Dan is evil.');
    expect(yes).toContain('Cat is evil.');
  });

  it('leaves out statements that need something to have happened yet', () => {
    const all = [...yes, ...no];
    expect(all.some((t) => /yesterday|dead|to die/.test(t))).toBe(false);
  });
});

function neighbourIsEvil(name: string): boolean {
  const order = SEATS.map(([n]) => n);
  const i = order.indexOf(name);
  return [order[(i + 1) % 10]!, order[(i + 9) % 10]!].some((n) => EVIL.has(n));
}

describe('Savant statements about last night', () => {
  const night = (...steps: Array<[string, StepResult]>): GameEvent[] =>
    steps.map(([stepId, result]) => ({ type: 'NightStepCompleted', night: 1, stepId, result }));
  const state = buildGame(
    SEATS,
    [
      { type: 'NightStarted', night: 1 },
      ...night(
        ['witch', { kind: 'choice', playerIds: ['cat'] }],
        ['cerenovus', { kind: 'picked', playerIds: ['ben'], characterId: 'sage' }],
        ['clockmaker', { kind: 'number', value: 1 }],
        ['dreamer', { kind: 'pair', playerIds: ['ann'], characterIds: ['savant', 'witch'] }],
      ),
      { type: 'DawnReached', night: 1 },
    ],
    'sects-and-violets',
  );
  const ideas = allIdeas(state);
  const yes = texts(ideas, true);
  const no = texts(ideas, false);

  it('knows what the Minions chose', () => {
    expect(yes).toContain('The Witch chose an evil player last night.');
    expect(no).toContain('The Witch chose a good player last night.');
    expect(yes).toContain('The Cerenovus chose a good player last night.');
    expect(yes).toContain('An evil player chose themself last night.');
  });

  it('knows who chose whom', () => {
    // Ben (next to Ann) was chosen by the Cerenovus.
    expect(yes).toContain('Exactly 1 of your neighbours was chosen by another player last night.');
    expect(yes).toContain('Exactly 1 player was shown a number last night.');
    // The Dreamer chose Ann, who's good.
    expect(yes).toContain('No Townsfolk chose an evil player last night.');
  });

  it("says it's false when the character isn't there to choose", () => {
    const quiet = texts(allIdeas(game()), false);
    expect(quiet).toContain('The Witch chose a good player last night.');
    expect(quiet).toContain('The Witch chose an evil player last night.');
    expect(quiet.some((t) => t.startsWith('The Snake Charmer chose'))).toBe(true);
  });

  it('does not say what the Snake Charmer chose once they have swapped with the Demon', () => {
    const swapped = apply(
      buildGame(
        [...SEATS.slice(0, 7), ['Hal', 'snakecharmer'], SEATS[8]!, SEATS[9]!],
        [{ type: 'NightStarted', night: 1 }],
        'sects-and-violets',
      ),
      {
        type: 'NightStepCompleted',
        night: 1,
        stepId: 'snakecharmer',
        result: { kind: 'choice', playerIds: ['dan'] },
      },
      {
        type: 'CharacterChanged',
        playerId: 'hal',
        characterId: 'vortox',
        cause: 'snakecharmer',
        alignment: 'evil',
      },
      {
        type: 'CharacterChanged',
        playerId: 'dan',
        characterId: 'snakecharmer',
        cause: 'snakecharmer',
        alignment: 'good',
      },
      { type: 'DawnReached', night: 1 },
    );
    const all = allIdeas(swapped);
    expect(all.some((i) => i.text.startsWith('The Snake Charmer chose'))).toBe(false);
  });
});

describe('Savant statements later in the game', () => {
  const later = (...extra: GameEvent[]) =>
    buildGame(
      SEATS,
      [
        ...until({ kind: 'day', day: 1 }),
        { type: 'NominationMade', nominationId: 'n1', nominatorId: 'cat', nomineeId: 'eve' },
        { type: 'VoteRecorded', nominationId: 'n1', voterId: 'ben', voted: true },
        { type: 'VoteRecorded', nominationId: 'n1', voterId: 'dan', voted: true },
        { type: 'Executed', playerId: 'eve' },
        { type: 'NightStarted', night: 2 },
        { type: 'PlayerDied', playerId: 'fin', cause: 'demon' },
        { type: 'DawnReached', night: 2 },
        ...extra,
      ],
      'sects-and-violets',
    );

  it("uses yesterday's nominations and votes", () => {
    const ideas = allIdeas(later());
    const yes = texts(ideas, true);
    const no = texts(ideas, false);
    expect(yes).toContain('An Outsider was nominated yesterday.');
    expect(no).toContain('No Outsider was nominated yesterday.');
    expect(no).toContain('An evil player was nominated yesterday.');
    expect(yes).toContain('Exactly 1 evil player voted yesterday.');
    expect(yes).toContain('No Outsiders voted yesterday.');
  });

  it('leaves out what the Flowergirl or Town Crier already learn', () => {
    const without = allIdeas(later());
    expect(without.some((i) => i.text === 'A Demon voted yesterday.' && i.truth)).toBe(true);
    const seats = SEATS.map((s): [string, string] => (s[0] === 'Gus' ? ['Gus', 'flowergirl'] : s));
    const withFlowergirl = allIdeas(
      buildGame(
        seats,
        [
          ...until({ kind: 'day', day: 1 }),
          { type: 'NominationMade', nominationId: 'n1', nominatorId: 'cat', nomineeId: 'eve' },
          { type: 'VoteRecorded', nominationId: 'n1', voterId: 'dan', voted: true },
          { type: 'NightStarted', night: 2 },
          { type: 'DawnReached', night: 2 },
        ],
        'sects-and-violets',
      ),
    );
    expect(withFlowergirl.some((i) => i.text.includes('Demon voted'))).toBe(false);
  });

  it('says nothing about votes if they were not recorded', () => {
    const none = allIdeas(
      buildGame(SEATS, [...until({ kind: 'day', day: 2 })], 'sects-and-violets'),
    );
    expect(none.some((i) => i.topic === 'votes')).toBe(false);
    const noVotes = allIdeas(
      buildGame(
        SEATS,
        [
          ...until({ kind: 'day', day: 1 }),
          { type: 'NominationMade', nominationId: 'n1', nominatorId: 'cat', nomineeId: 'eve' },
          { type: 'NightStarted', night: 2 },
          { type: 'DawnReached', night: 2 },
        ],
        'sects-and-violets',
      ),
    );
    // Who nominated is known, but "no Outsiders voted" can't be trusted without the votes.
    expect(noVotes.some((i) => i.text.endsWith('nominated yesterday.'))).toBe(true);
    expect(noVotes.some((i) => /voted yesterday/.test(i.text))).toBe(false);
  });

  it('knows about the dead, unless the Oracle learns that anyway', () => {
    const noOracle = SEATS.map((s): [string, string] =>
      s[0] === 'Fin' ? ['Fin', 'seamstress'] : s,
    );
    const yes = texts(
      allIdeas(
        buildGame(
          noOracle,
          [
            ...until({ kind: 'day', day: 1 }),
            { type: 'Executed', playerId: 'cat' },
            { type: 'NightStarted', night: 2 },
            { type: 'PlayerDied', playerId: 'gus', cause: 'other' },
            { type: 'DawnReached', night: 2 },
          ],
          'sects-and-violets',
        ),
      ),
      true,
    );
    expect(yes).toContain('Exactly 1 dead player is evil.');
    expect(yes).toContain('At least one evil player is dead.');
    expect(yes).toContain('The first player to die was evil.');
    expect(yes).toContain('Gus died last night, but not because of a Demon.');

    const oracle = allIdeas(later());
    expect(oracle.some((i) => i.text.includes('dead player'))).toBe(false);
    expect(texts(oracle, false)).toContain('Fin died last night, but not because of a Demon.');
  });

  it('notices players who have changed sides', () => {
    const turned = apply(later(), {
      type: 'CharacterChanged',
      playerId: 'ben',
      characterId: 'fanggu',
      cause: 'fanggu',
      alignment: 'evil',
    });
    expect(texts(allIdeas(turned), true)).toContain('A player who started good is now evil.');
    expect(texts(allIdeas(later()), false)).toContain('A player who started good is now evil.');
  });
});

describe('Savant ideas in use', () => {
  it('can be kept to statements about one player', () => {
    const ideas = savantIdeas(game(), 'ann', { random: seededRandom(5), focus: 'hal' });
    expect(ideas.length).toBeGreaterThan(5);
    for (const idea of ideas) expect(idea.about).toContain('hal');
  });

  it('gives a different statement each time, and the right kind', () => {
    const state = game();
    let seed = 0;
    const seen = new Set<string>();
    for (let i = 0; i < 30; i++) {
      const next = nextSavantIdea(state, 'ann', { truth: false, strength: 'gentle' }, seed);
      seed = next.seed;
      expect(next.idea?.truth).toBe(false);
      expect(next.idea?.strength).toBe('gentle');
      seen.add(next.idea!.text);
    }
    expect(seen.size).toBeGreaterThan(10);
  });

  it("doesn't pick the same kind as the other statement, or repeat what's been told", () => {
    const state = game();
    const first = nextSavantIdea(state, 'ann', { truth: true, strength: 'medium' }, 0).idea!;
    for (let seed = 0; seed < 40; seed++) {
      const { idea } = nextSavantIdea(
        state,
        'ann',
        { truth: true, strength: 'medium', notKeys: [first.key], notTexts: [first.text] },
        seed,
      );
      expect(idea?.key).not.toBe(first.key);
      expect(idea?.text).not.toBe(first.text);
    }
  });

  it('gets stronger as the game goes on', () => {
    expect(savantStrengthFor(1)).toBe('gentle');
    expect(savantStrengthFor(2)).toBe('gentle');
    expect(savantStrengthFor(3)).toBe('medium');
    expect(savantStrengthFor(5)).toBe('strong');
  });
});

describe('What the Savant may be told', () => {
  const noVortox = SEATS.map((s): [string, string] => (s[0] === 'Dan' ? ['Dan', 'nodashii'] : s));
  const poison: GameEvent = {
    type: 'ReminderAdded',
    reminderId: 'r',
    playerId: 'ann',
    label: 'Poisoned',
    sourceCharacterId: 'nodashii',
    sourcePlayerId: null,
    expires: 'never',
  };

  it('1 true and 1 false normally', () => {
    const state = buildGame(noVortox, until({ kind: 'day', day: 1 }), 'sects-and-violets');
    expect(savantRule(state, 'ann')).toBe('one-of-each');
  });

  it('any 2 when drunk or poisoned', () => {
    const state = buildGame(
      noVortox,
      [...until({ kind: 'day', day: 1 }), poison],
      'sects-and-violets',
    );
    expect(savantRule(state, 'ann')).toBe('any');
  });

  it('2 false under the Vortox, even if drunk or poisoned ⚠', () => {
    expect(savantRule(game(), 'ann')).toBe('both-false');
    expect(savantRule(game(poison), 'ann')).toBe('both-false');
  });

  it('1 true and 1 false if the Barista made them sober and healthy, even with the Vortox ⚠', () => {
    const barista: GameEvent = {
      type: 'ReminderAdded',
      reminderId: 'b',
      playerId: 'ann',
      label: 'Sober & Healthy',
      sourceCharacterId: 'barista',
      sourcePlayerId: null,
      expires: 'dusk',
    };
    expect(savantRule(game(barista), 'ann')).toBe('one-of-each');
  });

  it('a dead Vortox no longer binds them', () => {
    expect(savantRule(game({ type: 'PlayerDied', playerId: 'dan', cause: 'other' }), 'ann')).toBe(
      'one-of-each',
    );
  });
});
