import { describe, expect, it } from 'vitest';
import type { GameEvent } from '../model/events';
import { buildGame, until, type SeatSpec } from '../testing/builders';
import { dayActors } from './actions';
import { dayNotices } from './notices';

const GAME: SeatSpec[] = [
  ['Zoe', 'imp'],
  ['Alex', 'scarletwoman'],
  ['Luca', 'virgin'],
  ['Mia', 'chef'],
  ['Ben', 'slayer'],
  ['Sam', 'saint'],
  ['Priya', 'empath'],
  ['Lee', 'butler'],
  ['Tom', 'bureaucrat', 'evil'],
];

const poison = (playerId: string): GameEvent => ({
  type: 'ReminderAdded',
  reminderId: `p-${playerId}`,
  playerId,
  label: 'Poisoned',
  sourceCharacterId: 'poisoner',
  sourcePlayerId: null,
  expires: 'dusk',
});

const day1 = until({ kind: 'day', day: 1 });
const OPEN: GameEvent = { type: 'NominationsOpened' };

const text = (seats: SeatSpec[], events: GameEvent[], scriptId?: string) =>
  dayNotices(buildGame(seats, events, scriptId)).map((n) => `${n.characterId}: ${n.text}`);

/** The day's notes during nominations. */
const notes = (seats: SeatSpec[], extra: GameEvent[] = []) =>
  text(seats, [...day1, OPEN, ...extra]);

describe('day notices', () => {
  it('covers the characters that matter for nominations, votes and executions', () => {
    const all = notes(GAME, [
      {
        type: 'ReminderAdded',
        reminderId: 'm',
        playerId: 'priya',
        label: 'Master',
        sourceCharacterId: 'butler',
        sourcePlayerId: 'lee',
        expires: 'dusk',
      },
      {
        type: 'ReminderAdded',
        reminderId: 'b',
        playerId: 'mia',
        label: '3 Votes',
        sourceCharacterId: 'bureaucrat',
        sourcePlayerId: 'tom',
        expires: 'dusk',
      },
    ]);
    expect(all.find((n) => n.startsWith('virgin'))).toContain('Luca (seat 3) is the Virgin');
    expect(all.find((n) => n.startsWith('slayer'))).toContain('Ben (seat 5) is the Slayer');
    expect(all.find((n) => n.startsWith('saint'))).toContain("if they're executed, evil wins");
    expect(all.find((n) => n.startsWith('butler'))).toContain('their Master, Priya (seat 7)');
    expect(all.find((n) => n.startsWith('bureaucrat'))).toContain(
      "Mia (seat 4)'s vote counts as 3 votes today",
    );
    expect(all.find((n) => n.startsWith('imp'))).toContain(
      "if they're executed or shot by the Slayer (Ben) today, Alex (seat 2), the Scarlet Woman, becomes the Demon and the game goes on (8 alive",
    );
    // Characters with nothing to do by day stay quiet.
    expect(all.some((n) => n.startsWith('chef') || n.startsWith('empath'))).toBe(false);
  });

  it('says what poison changes', () => {
    const all = notes(GAME, [poison('luca'), poison('sam')]);
    expect(all.find((n) => n.startsWith('virgin'))).toContain(
      "Luca (seat 3) is the Virgin, but they're poisoned: nothing happens when they're nominated",
    );
    expect(all.find((n) => n.startsWith('saint'))).toContain("doesn't lose the game");
  });

  it('a Drunk who thinks they are the Slayer gets a warning', () => {
    const seats = GAME.map((s): SeatSpec => (s[0] === 'Ben' ? ['Ben', 'drunk', 'slayer'] : s));
    const slayer = notes(seats).find((n) => n.startsWith('slayer'));
    expect(slayer).toContain("thinks they're the Slayer, but they're the Drunk");
  });

  it('good wins outright if the Demon dies without an eligible Scarlet Woman', () => {
    const seats = GAME.map((s): SeatSpec => (s[0] === 'Alex' ? ['Alex', 'poisoner'] : s));
    expect(notes(seats).find((n) => n.startsWith('imp'))).toContain('today, good wins.');
    expect(notes(GAME, [poison('alex')]).find((n) => n.startsWith('imp'))).toContain(
      "good wins (the Scarlet Woman is drunk or poisoned, so she can't take over)",
    );
  });

  it('only mentions the ways the Demon could die in this game', () => {
    // No Slayer: just execution.
    const noSlayer = GAME.map((s): SeatSpec => (s[0] === 'Ben' ? ['Ben', 'empath'] : s));
    expect(notes(noSlayer).find((n) => n.startsWith('imp'))).toContain(
      "if they're executed today,",
    );
    // A poisoned Slayer's shot can't kill, so it isn't mentioned.
    expect(notes(GAME, [poison('ben')]).find((n) => n.startsWith('imp'))).toContain(
      "if they're executed today,",
    );
    // After today's execution, only the Slayer is left; with no Slayer either, no note at all.
    const executed: GameEvent[] = [{ type: 'Executed', playerId: 'mia' }];
    expect(notes(GAME, executed).find((n) => n.startsWith('imp'))).toContain(
      "if they're shot by the Slayer (Ben) today",
    );
    expect(notes(noSlayer, executed).some((n) => n.startsWith('imp'))).toBe(false);
    // ...and the Saint can't be executed today any more.
    expect(notes(GAME, executed).some((n) => n.startsWith('saint'))).toBe(false);
  });
});

describe('the two parts of the day', () => {
  /** The day's notes while everyone's talking. */
  const talking = (seats: SeatSpec[], extra: GameEvent[] = [], scriptId?: string) =>
    text(seats, [...day1, ...extra], scriptId);
  const who = (all: string[]) => all.map((n) => n.split(':')[0]);
  const SNV = 'sects-and-violets';
  const SNV_GAME: SeatSpec[] = [
    ['Ann', 'savant'],
    ['Ben', 'artist'],
    ['Cat', 'witch'],
    ['Dan', 'vortox'],
    ['Eve', 'mutant'],
    ['Fin', 'eviltwin'],
  ];
  const cursed: GameEvent = {
    type: 'ReminderAdded',
    reminderId: 'c',
    playerId: 'ben',
    label: 'Cursed',
    sourceCharacterId: 'witch',
    sourcePlayerId: 'cat',
    expires: 'dusk',
  };

  it('a game starts each day with everyone talking, and goes back to that at dusk', () => {
    const day = buildGame(GAME, day1);
    expect(day.nominationsOpen).toBe(false);
    const open = buildGame(GAME, [...day1, OPEN]);
    expect(open.nominationsOpen).toBe(true);
    const nextDay = buildGame(GAME, [
      ...day1,
      OPEN,
      { type: 'NightStarted', night: 2 },
      { type: 'DawnReached', night: 2 },
    ]);
    expect(nextDay.nominationsOpen).toBe(false);
  });

  it('can only move on or go back by day', () => {
    expect(() => buildGame(GAME, [OPEN])).toThrow("it isn't day");
    expect(() => buildGame(GAME, [...day1, { type: 'NightStarted', night: 2 }, OPEN])).toThrow(
      "it isn't day",
    );
  });

  it('nominations can be gone back on', () => {
    const back = buildGame(GAME, [...day1, OPEN, { type: 'NominationsClosed' }]);
    expect(back.nominationsOpen).toBe(false);
    expect(who(dayNotices(back).map((n) => `${n.characterId}: ${n.text}`))).not.toContain('virgin');
  });

  it('what only matters for nominations, votes and executions waits for them', () => {
    const today = who(talking(GAME));
    const later = who(notes(GAME));
    for (const id of ['virgin', 'saint']) {
      expect(today).not.toContain(id);
      expect(later).toContain(id);
    }
    // A Mayor, and vote-changing Travellers, the same.
    const small: SeatSpec[] = [
      ['Zoe', 'imp'],
      ['Mia', 'mayor'],
      ['Tom', 'thief', 'evil'],
      ['Sue', 'beggar', 'good'],
    ];
    const reminder: GameEvent = {
      type: 'ReminderAdded',
      reminderId: 't',
      playerId: 'zoe',
      label: 'Negative Vote',
      sourceCharacterId: 'thief',
      sourcePlayerId: 'tom',
      expires: 'dusk',
    };
    expect(who(talking(small, [reminder]))).toEqual([]);
    expect(who(notes(small, [reminder]))).toEqual(
      expect.arrayContaining(['mayor', 'thief', 'beggar']),
    );
  });

  it('the Slayer can shoot any time, so that note stays all day', () => {
    expect(who(talking(GAME))).toContain('slayer');
    expect(who(notes(GAME))).toContain('slayer');
  });

  it('while everyone talks, the Demon can only die to the Slayer', () => {
    expect(talking(GAME).find((n) => n.startsWith('imp'))).toContain(
      "if they're shot by the Slayer (Ben) today,",
    );
    const noSlayer = GAME.map((s): SeatSpec => (s[0] === 'Ben' ? ['Ben', 'empath'] : s));
    expect(who(talking(noSlayer))).not.toContain('imp');
    expect(who(notes(noSlayer))).toContain('imp');
  });

  it('a Gunslinger needs a vote first', () => {
    const seats: SeatSpec[] = [
      ['Zoe', 'imp'],
      ['Gus', 'gunslinger', 'good'],
    ];
    expect(who(talking(seats))).toEqual([]);
    expect(notes(seats).find((n) => n.startsWith('imp'))).toContain('shot by the Gunslinger (Gus)');
    expect(who(notes(seats))).toContain('gunslinger');
  });

  it('the Witch’s curse only comes up once nominations start', () => {
    expect(who(talking(SNV_GAME, [cursed], SNV))).not.toContain('witch');
    expect(who(text(SNV_GAME, [...day1, OPEN, cursed], SNV))).toContain('witch');
  });

  it('a Savant’s visit and the Artist’s question are for while everyone talks', () => {
    const today = who(talking(SNV_GAME, [], SNV));
    const later = who(text(SNV_GAME, [...day1, OPEN], SNV));
    for (const id of ['savant', 'artist']) {
      expect(today).toContain(id);
      expect(later).not.toContain(id);
    }
  });

  it('breaking madness can get someone executed all day', () => {
    expect(who(talking(SNV_GAME, [], SNV))).toContain('mutant');
    expect(who(text(SNV_GAME, [...day1, OPEN], SNV))).toContain('mutant');
  });

  it('the Vortox’s dusk win is for nominations', () => {
    const vortoxWin = (n: string) => n.includes('evil wins at dusk');
    expect(talking(SNV_GAME, [], SNV).some(vortoxWin)).toBe(false);
    expect(text(SNV_GAME, [...day1, OPEN], SNV).some(vortoxWin)).toBe(true);
  });

  it('the Twins are for nominations', () => {
    const twin: GameEvent = { type: 'TwinChosen', playerId: 'ann' };
    expect(who(talking(SNV_GAME, [twin], SNV))).not.toContain('eviltwin');
    expect(who(text(SNV_GAME, [...day1, OPEN, twin], SNV))).toContain('eviltwin');
  });

  it('says what to answer the Artist, and what the Savant gets', () => {
    const healthy: SeatSpec[] = [
      ['Ann', 'savant'],
      ['Ben', 'artist'],
      ['Dan', 'fanggu'],
    ];
    const artistNote = (all: string[]) => all.find((n) => n.startsWith('artist'));
    const savantNote = (all: string[]) => all.find((n) => n.startsWith('savant'));
    expect(artistNote(talking(healthy, [], SNV))).toContain('Answer truthfully');
    expect(savantNote(talking(healthy, [], SNV))).toContain('(1 true, 1 false)');
    // The Vortox: false, even if they're poisoned.
    expect(artistNote(talking(SNV_GAME, [poison('ben')], SNV))).toContain('must be false');
    expect(savantNote(talking(SNV_GAME, [poison('ann')], SNV))).toContain(
      '2 false statements: the Vortox is in play',
    );
    // Poisoned without the Vortox: your call.
    expect(artistNote(talking(healthy, [poison('ben')], SNV))).toContain(
      "They're poisoned, so any answer is your call.",
    );
    expect(savantNote(talking(healthy, [poison('ann')], SNV))).toContain(
      "they're poisoned, so any 2",
    );
    // Once it's used, nothing more to say.
    const used: GameEvent = {
      type: 'ReminderAdded',
      reminderId: 'n',
      playerId: 'ben',
      label: 'No Ability',
      sourceCharacterId: 'artist',
      sourcePlayerId: null,
      expires: 'never',
    };
    expect(artistNote(talking(healthy, [used], SNV))).toBeUndefined();
  });

  it('a Philosopher who gained an ability gets its notes', () => {
    const seats: SeatSpec[] = [
      ['Ann', 'philosopher'],
      ['Ben', 'empath'],
      ['Dan', 'fanggu'],
    ];
    const gained: GameEvent = { type: 'PhilosopherChose', playerId: 'ann', characterId: 'artist' };
    expect(talking(seats, [], SNV).find((n) => n.startsWith('artist'))).toBeUndefined();
    expect(talking(seats, [gained], SNV).find((n) => n.startsWith('artist'))).toContain(
      'Ann (seat 1) is the Artist',
    );
  });

  it('a working Mastermind keeps the game going after the Demon’s execution', () => {
    const BMR = 'bad-moon-rising';
    const seats: SeatSpec[] = [
      ['Zoe', 'zombuul'],
      ['Mia', 'mastermind'],
      ['Sam', 'sailor'],
    ];
    const demon = (all: string[]) => all.find((n) => n.includes('is the Demon'));
    expect(demon(text(seats, [...day1, OPEN], BMR))).toContain(
      "if they're executed today, the game goes on for 1 more day (the Mastermind).",
    );
    // Drunk or poisoned, the Mastermind does nothing.
    expect(demon(text(seats, [...day1, OPEN, poison('mia')], BMR))).toContain(
      "if they're executed today, good wins.",
    );
    // Any other way of dying still ends it.
    const shot: SeatSpec[] = [...seats, ['Gus', 'gunslinger', 'good']];
    expect(demon(text(shot, [...day1, OPEN], BMR))).toContain(
      'good wins, but after an execution the game goes on for 1 more day (the Mastermind).',
    );
  });

  it('who could be executed for madness, before nominations start', () => {
    const state = buildGame(SNV_GAME, day1, SNV);
    expect(dayActors(state).mad.map((p) => p.id)).toEqual(['eve']);
    const told = buildGame(
      SNV_GAME,
      [
        ...day1,
        {
          type: 'ReminderAdded',
          reminderId: 'm',
          playerId: 'ann',
          label: 'Mad',
          sourceCharacterId: 'cerenovus',
          sourcePlayerId: null,
          expires: 'dusk',
        },
      ],
      SNV,
    );
    expect(dayActors(told).mad.map((p) => p.id)).toEqual(['ann', 'eve']);
    // A drunk or poisoned Mutant can't break madness.
    const poisoned = buildGame(SNV_GAME, [...day1, poison('eve')], SNV);
    expect(dayActors(poisoned).mad).toEqual([]);
    // Nobody on the script to worry about: no early executions.
    expect(dayActors(buildGame(GAME, day1)).mad).toEqual([]);
  });
});
