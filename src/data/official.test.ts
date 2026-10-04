import { describe, expect, it } from 'vitest';
import { getCharacter, NIGHT_SHEET, TRAVELLERS } from './characters';
import { TROUBLE_BREWING } from './scripts';

// Sanity checks on the committed official data, so a bad sync can't slip through.
describe('official data', () => {
  it('Trouble Brewing has 13 Townsfolk, 4 Outsiders, 4 Minions and 1 Demon', () => {
    const teams = TROUBLE_BREWING.characterIds.map((id) => getCharacter(id).team);
    const count = (team: string) => teams.filter((t) => t === team).length;
    expect([count('townsfolk'), count('outsider'), count('minion'), count('demon')]).toEqual([
      13, 4, 4, 1,
    ]);
  });

  it('every TB character with a night reminder is on the matching night sheet, and vice versa', () => {
    for (const id of TROUBLE_BREWING.characterIds) {
      const def = getCharacter(id);
      expect(NIGHT_SHEET.firstNight.includes(id), `${id} first night`).toBe(
        Boolean(def.firstNightReminder),
      );
      expect(NIGHT_SHEET.otherNight.includes(id), `${id} other nights`).toBe(
        Boolean(def.otherNightReminder),
      );
    }
  });

  it('includes the Trouble Brewing travellers', () => {
    const ids = TRAVELLERS.map((t) => t.id);
    expect(ids).toEqual(
      expect.arrayContaining(['scapegoat', 'gunslinger', 'beggar', 'bureaucrat', 'thief']),
    );
  });

  it('the Drunk and Baron are flagged as setup characters', () => {
    expect(getCharacter('drunk').setup).toBe(true);
    expect(getCharacter('baron').setup).toBe(true);
  });
});
