import { describe, expect, it } from 'vitest';
import type { GameEvent } from '../model/events';
import { buildGame, type SeatSpec } from '../testing/builders';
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

const notes = (seats: SeatSpec[], extra: GameEvent[] = []) =>
  dayNotices(buildGame(seats, extra)).map((n) => `${n.characterId}: ${n.text}`);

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
    expect(all.find((n) => n.startsWith('imp'))).toContain('the Scarlet Woman becomes the Demon');
    expect(all.find((n) => n.startsWith('scarletwoman'))).toContain('8 players alive');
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
    expect(notes(seats).find((n) => n.startsWith('imp'))).toContain('good wins');
  });
});
