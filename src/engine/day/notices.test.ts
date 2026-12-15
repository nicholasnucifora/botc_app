import { describe, expect, it } from 'vitest';
import type { GameEvent } from '../model/events';
import { buildGame, until, type SeatSpec } from '../testing/builders';
import { dayActors } from './actions';
import { noteText } from './note';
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

/** Each note as plain words ("characterId: the note"), names where the icons go. */
const text = (seats: SeatSpec[], events: GameEvent[], scriptId?: string) => {
  const state = buildGame(seats, events, scriptId);
  return dayNotices(state).map((n) => `${n.characterId}: ${noteText(n.parts, state)}`);
};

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
    expect(all.find((n) => n.startsWith('virgin'))).toBe(
      "virgin: The first time Luca is nominated, if it's by a Townsfolk, that player is executed and the day ends.",
    );
    expect(all.find((n) => n.startsWith('slayer'))).toBe(
      'slayer: Ben can shoot once. If Ben shoots Zoe, the game continues and Alex becomes the Imp.',
    );
    expect(all.find((n) => n.startsWith('saint'))).toBe(
      'saint: If Sam is executed, the game ends and evil wins.',
    );
    expect(all.find((n) => n.startsWith('butler'))).toBe(
      'butler: Lee may only vote if their Master, Priya, votes too.',
    );
    expect(all.find((n) => n.startsWith('bureaucrat'))).toBe(
      "bureaucrat: Mia's vote counts as 3 today (Tom).",
    );
    expect(all.find((n) => n.startsWith('imp'))).toBe(
      'imp: If Zoe is executed, the game continues and Alex becomes the Imp.',
    );
    // Characters with nothing to do by day stay quiet.
    expect(all.some((n) => n.startsWith('chef') || n.startsWith('empath'))).toBe(false);
  });

  it('says what poison changes', () => {
    const all = notes(GAME, [poison('luca'), poison('sam')]);
    expect(all.find((n) => n.startsWith('virgin'))).toContain(
      "Luca is poisoned: nothing happens when they're nominated, and it's still used up.",
    );
    expect(all.find((n) => n.startsWith('saint'))).toBe(
      "saint: Sam is poisoned: if they're executed, the game continues.",
    );
  });

  it('a Drunk who thinks they are the Slayer gets a warning', () => {
    const seats = GAME.map((s): SeatSpec => (s[0] === 'Ben' ? ['Ben', 'drunk', 'slayer'] : s));
    const slayer = notes(seats).find((n) => n.startsWith('slayer'));
    expect(slayer).toContain("Ben thinks they're the Slayer: their shot does nothing");
  });

  it('good wins outright if the Demon dies without an eligible Scarlet Woman', () => {
    const seats = GAME.map((s): SeatSpec => (s[0] === 'Alex' ? ['Alex', 'poisoner'] : s));
    expect(notes(seats).find((n) => n.startsWith('imp'))).toBe(
      'imp: If Zoe is executed, the game ends and good wins.',
    );
    expect(notes(GAME, [poison('alex')]).find((n) => n.startsWith('imp'))).toBe(
      'imp: If Zoe is executed, the game ends and good wins: Alex is drunk or poisoned, so can’t take over.',
    );
    // With fewer than 5 alive, she can't take over either.
    const fewer = GAME.slice(0, 4);
    expect(notes(fewer).find((n) => n.startsWith('imp'))).toBe(
      'imp: If Zoe is executed, the game ends and good wins: only 4 alive, so Alex can’t take over.',
    );
  });

  it('says what executing the Demon does, only until today’s execution', () => {
    const demonNote = (all: string[]) => all.some((n) => n.startsWith('imp'));
    expect(demonNote(notes(GAME))).toBe(true);
    // After today's execution, only the Slayer could kill them, and the Slayer's note says so.
    const executed: GameEvent[] = [{ type: 'Executed', playerId: 'mia' }];
    expect(demonNote(notes(GAME, executed))).toBe(false);
    expect(notes(GAME, executed).find((n) => n.startsWith('slayer'))).toContain(
      'If Ben shoots Zoe, the game continues and Alex becomes the Imp.',
    );
    // ...and the Saint can't be executed today any more.
    expect(notes(GAME, executed).some((n) => n.startsWith('saint'))).toBe(false);
  });

  it('with 3 alive, says executing anyone else ends it too', () => {
    const three: SeatSpec[] = [
      ['Zoe', 'imp'],
      ['Mia', 'chef'],
      ['Sam', 'empath'],
    ];
    expect(notes(three).find((n) => n.startsWith('imp'))).toBe(
      'imp: If Zoe is executed, the game ends and good wins. If Mia or Sam is, the game ends and evil wins.',
    );
    // Not when someone would survive it (a sober Sailor can't die).
    const sailor: SeatSpec[] = [
      ['Zoe', 'po'],
      ['Mia', 'chef'],
      ['Sam', 'sailor'],
    ];
    expect(text(sailor, [...day1, OPEN], 'bad-moon-rising').find((n) => n.startsWith('po'))).toBe(
      'po: If Zoe is executed, the game ends and good wins.',
    );
  });

  it('picks out how the game goes, to skim: green if it carries on, red if it ends', () => {
    const imp = (seats: SeatSpec[]) =>
      dayNotices(buildGame(seats, [...day1, OPEN])).find((n) => n.characterId === 'imp')!;
    expect(imp(GAME).parts).toContainEqual({
      em: ['the game continues and ', { player: 'alex' }, ' becomes the ', { character: 'imp' }],
      tone: 'continues',
    });
    const noScarletWoman = GAME.map((s): SeatSpec => (s[0] === 'Alex' ? ['Alex', 'poisoner'] : s));
    expect(imp(noScarletWoman).parts).toContainEqual({
      em: ['the game ends and good wins'],
      tone: 'ends',
    });
  });
});

describe('recording from a note', () => {
  it('the Slayer, Virgin and Gunslinger notes have their day action, with who it is', () => {
    const seats: SeatSpec[] = [...GAME, ['Gus', 'gunslinger', 'good']];
    const state = buildGame(seats, [...day1, OPEN]);
    const acts = Object.fromEntries(dayNotices(state).map((n) => [n.characterId, n.act]));
    expect(acts.slayer).toEqual({ label: 'Slayer shot', kind: 'slayer', actorId: 'ben' });
    expect(acts.virgin).toEqual({ label: 'Virgin nominated', kind: 'virgin', actorId: 'luca' });
    expect(acts.gunslinger).toMatchObject({ kind: 'gunslinger', actorId: 'gus' });
    // Nothing to record from the Saint's note.
    expect(acts.saint).toBeUndefined();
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
    expect(
      who(dayNotices(back).map((n) => `${n.characterId}: ${noteText(n.parts, back)}`)),
    ).not.toContain('virgin');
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

  it('while everyone talks, the Demon can only die to the Slayer, whose note says what then', () => {
    expect(who(talking(GAME))).not.toContain('imp');
    expect(talking(GAME).find((n) => n.startsWith('slayer'))).toContain(
      'If Ben shoots Zoe, the game continues and Alex becomes the Imp.',
    );
    expect(who(notes(GAME))).toContain('imp');
  });

  it('spells out what each Demon’s death does when there are two', () => {
    const seats: SeatSpec[] = [
      ['Zoe', 'imp'],
      ['Dan', 'imp'],
      ['Ben', 'slayer'],
      ['Mia', 'chef'],
      ['Sam', 'empath'],
    ];
    expect(notes(seats).find((n) => n.startsWith('slayer'))).toBe(
      'slayer: Ben can shoot once. If Ben shoots Zoe, the game continues: Dan is a Demon too. If Ben shoots Dan, the game continues: Zoe is a Demon too.',
    );
  });

  it('a Gunslinger needs a vote first', () => {
    const seats: SeatSpec[] = [
      ['Zoe', 'imp'],
      ['Gus', 'gunslinger', 'good'],
    ];
    expect(who(talking(seats))).toEqual([]);
    expect(who(notes(seats))).toEqual(expect.arrayContaining(['imp', 'gunslinger']));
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
    const vortoxWin = (n: string) => n.includes('at dusk the game ends and evil wins');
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
    expect(savantNote(talking(healthy, [], SNV))).toContain('2 statements, 1 true and 1 false');
    // The Vortox: false, even if they're poisoned.
    expect(artistNote(talking(SNV_GAME, [poison('ben')], SNV))).toContain('must be false');
    expect(savantNote(talking(SNV_GAME, [poison('ann')], SNV))).toContain(
      '2 false statements (the Vortox is in play)',
    );
    // Poisoned without the Vortox: your call.
    expect(artistNote(talking(healthy, [poison('ben')], SNV))).toContain(
      "They're poisoned, so any answer is your call.",
    );
    expect(savantNote(talking(healthy, [poison('ann')], SNV))).toContain(
      "any 2 statements (they're poisoned)",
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
      'Ann (as the Artist) may ask you',
    );
  });

  it('a working Mastermind keeps the game going after the Demon’s execution', () => {
    const BMR = 'bad-moon-rising';
    const seats: SeatSpec[] = [
      ['Zoe', 'po'],
      ['Mia', 'mastermind'],
      ['Sam', 'sailor'],
      ['Ann', 'chef'],
    ];
    const demon = (all: string[]) => all.find((n) => n.startsWith('po:'));
    expect(demon(text(seats, [...day1, OPEN], BMR))).toBe(
      'po: If Zoe is executed, the game continues for 1 more day (Mia).',
    );
    // The Demon's note says it, so the Mastermind has none of its own until the extra day.
    expect(text(seats, [...day1, OPEN], BMR).some((n) => n.startsWith('mastermind'))).toBe(false);
    // Drunk or poisoned, the Mastermind does nothing.
    expect(demon(text(seats, [...day1, OPEN, poison('mia')], BMR))).toBe(
      'po: If Zoe is executed, the game ends and good wins.',
    );
    // Any other way of dying still ends it.
    const shot: SeatSpec[] = [...seats, ['Gus', 'gunslinger', 'good']];
    expect(text(shot, [...day1, OPEN], BMR).find((n) => n.startsWith('gunslinger'))).toBe(
      "gunslinger: Straight after the first vote is tallied, Gus may choose a player who voted: they die. Whether they do or not, they can't later today. If it's Zoe, the game ends and good wins.",
    );
  });

  it('the Zombuul’s first death isn’t real, and the Devil’s Advocate saves who they chose', () => {
    const BMR = 'bad-moon-rising';
    const seats: SeatSpec[] = [
      ['Zoe', 'zombuul'],
      ['Dev', 'devilsadvocate'],
      ['Sam', 'chef'],
      ['Ann', 'empath'],
      ['Tom', 'gossip'],
    ];
    const all = text(seats, [...day1, OPEN], BMR);
    expect(all.find((n) => n.startsWith('zombuul: If'))).toBe(
      'zombuul: If Zoe is executed, the game continues: they live but seem dead (the Zombuul’s first death).',
    );
    const saved: GameEvent = {
      type: 'ReminderAdded',
      reminderId: 'd',
      playerId: 'sam',
      label: 'Survives Execution',
      sourceCharacterId: 'devilsadvocate',
      sourcePlayerId: 'dev',
      expires: 'dusk',
    };
    expect(text(seats, [...day1, OPEN, saved], BMR)).toContain(
      "devilsadvocate: If Sam is executed today, they don't die (Dev).",
    );
  });

  it('the Twins, the Saint and the Mayor say how the game ends', () => {
    const SNV = 'sects-and-violets';
    const twins: SeatSpec[] = [
      ['Ann', 'savant'],
      ['Dan', 'vortox'],
      ['Fin', 'eviltwin'],
      ['Ben', 'artist'],
      ['Cat', 'mutant'],
    ];
    const twin: GameEvent = { type: 'TwinChosen', playerId: 'ann' };
    expect(text(twins, [...day1, OPEN, twin], SNV).find((n) => n.startsWith('eviltwin'))).toBe(
      "eviltwin: If Ann (the good Twin) is executed, the game ends and evil wins. While Fin and Ann both live, good can't win.",
    );
    const mayor: SeatSpec[] = [
      ['Zoe', 'imp'],
      ['Mia', 'mayor'],
      ['Sam', 'chef'],
    ];
    expect(notes(mayor).find((n) => n.startsWith('mayor'))).toBe(
      'mayor: Only 3 alive: if nobody is executed today, at dusk the game ends and good wins (Mia).',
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
