import { describe, expect, it } from 'vitest';
import { TROUBLE_BREWING } from '../../data/scripts';
import { masterNightOrder, orderNightSteps } from './nightOrder';

// Expected orders come from docs/RULES_TROUBLE_BREWING.md §2. If the official night sheet
// changes, this test fails so the rules doc gets reviewed too.
const TB_TRAVELLERS = ['scapegoat', 'gunslinger', 'beggar', 'bureaucrat', 'thief'];
const SPECIAL = ['dusk', 'minioninfo', 'demoninfo', 'dawn'];
const everything = [...SPECIAL, ...TROUBLE_BREWING.characterIds, ...TB_TRAVELLERS];

describe('Trouble Brewing night order', () => {
  it('first night', () => {
    expect(orderNightSteps(everything, masterNightOrder('first'))).toEqual([
      'dusk',
      'bureaucrat',
      'thief',
      'minioninfo',
      'demoninfo',
      'poisoner',
      'washerwoman',
      'librarian',
      'investigator',
      'chef',
      'empath',
      'fortuneteller',
      'butler',
      'spy',
      'dawn',
    ]);
  });

  it('other nights', () => {
    expect(orderNightSteps(everything, masterNightOrder('other'))).toEqual([
      'dusk',
      'bureaucrat',
      'thief',
      'poisoner',
      'monk',
      'scarletwoman',
      'imp',
      'ravenkeeper',
      'empath',
      'fortuneteller',
      'undertaker',
      'butler',
      'spy',
      'dawn',
    ]);
  });

  it('only includes what was asked for, without duplicates', () => {
    expect(
      orderNightSteps(
        ['empath', 'poisoner', 'empath', 'not-a-character'],
        masterNightOrder('first'),
      ),
    ).toEqual(['poisoner', 'empath']);
  });

  it("uses a homebrew script's own order when it has one", () => {
    const script = { ...TROUBLE_BREWING, firstNight: ['dusk', 'empath', 'poisoner', 'dawn'] };
    expect(orderNightSteps(['poisoner', 'empath'], masterNightOrder('first', script))).toEqual([
      'empath',
      'poisoner',
    ]);
  });
});
