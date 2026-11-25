import { describe, expect, it } from 'vitest';
import { legalTeamCounts, sameCounts } from '../../engine/setup/counts';
import { bagCounts } from '../../engine/setup/preparedBags';
import { getCharacter } from '../characters';
import { BAD_MOON_RISING, getScript, SECTS_AND_VIOLETS, TROUBLE_BREWING } from '../scripts';
import { SCRIPT_ADVICE } from './advice';
import { bagHints } from './bagHints';
import { CHARACTER_GUIDE, TRAVELLER_IDS } from './characters';
import { searchGuide } from './search';
import { TERMS, TERM_GROUPS } from './terms';

const SCRIPTS = [TROUBLE_BREWING, BAD_MOON_RISING, SECTS_AND_VIOLETS];

describe('the words', () => {
  it('each word is listed once, under a group', () => {
    expect(new Set(TERMS.map((t) => t.id)).size).toBe(TERMS.length);
    const groups = new Set(TERM_GROUPS.map((g) => g.id));
    for (const term of TERMS) expect(groups.has(term.group), term.id).toBe(true);
  });

  it('leaves out what everyone knows', () => {
    const words = TERMS.map((t) => t.word.toLowerCase());
    for (const obvious of ['night', 'night*', 'day', 'choose', 'start knowing']) {
      expect(words).not.toContain(obvious);
    }
  });
});

describe('the characters', () => {
  it('covers every character on the three scripts and the Travellers, and nothing else', () => {
    const covered = new Set([...SCRIPTS.flatMap((s) => s.characterIds), ...TRAVELLER_IDS]);
    for (const id of covered) {
      const guide = CHARACTER_GUIDE[id];
      expect(guide?.tip, id).toBeTruthy();
      expect(guide?.run.length, id).toBeGreaterThan(0);
    }
    for (const id of Object.keys(CHARACTER_GUIDE)) expect(covered.has(id), id).toBe(true);
  });

  it('lists the Travellers on their own, since any of them can join any game', () => {
    for (const id of TRAVELLER_IDS) expect(getCharacter(id).team, id).toBe('traveller');
    expect(new Set(TRAVELLER_IDS).size).toBe(15);
  });
});

describe('the example bags', () => {
  it('has a few for every script, more than one for the harder ones', () => {
    expect(SCRIPT_ADVICE.map((a) => a.scriptId)).toEqual(SCRIPTS.map((s) => s.id));
    for (const advice of SCRIPT_ADVICE) {
      expect(advice.examples.length, advice.scriptId).toBeGreaterThanOrEqual(2);
    }
  });

  it('every one is a legal bag for its player count', () => {
    for (const advice of SCRIPT_ADVICE) {
      const script = getScript(advice.scriptId);
      for (const bag of advice.examples) {
        const where = `${advice.scriptId}: ${bag.title}`;
        expect(bag.characterIds, where).toHaveLength(bag.players);
        expect(new Set(bag.characterIds).size, where).toBe(bag.players);
        for (const id of bag.characterIds) expect(script.characterIds, where).toContain(id);
        const legal = legalTeamCounts(bag.players, bag.characterIds);
        expect(
          legal.some((c) => sameCounts(c, bagCounts(bag.characterIds))),
          where,
        ).toBe(true);
        // The Drunk thinks they're a Townsfolk that isn't in the bag.
        expect(bag.characterIds.includes('drunk'), where).toBe(bag.drunkBelieves !== undefined);
        if (bag.drunkBelieves) {
          expect(getCharacter(bag.drunkBelieves).team, where).toBe('townsfolk');
          expect(bag.characterIds, where).not.toContain(bag.drunkBelieves);
        }
      }
    }
  });
});

describe('search', () => {
  const characters = (query: string) =>
    searchGuide(query).flatMap((h) => (h.kind === 'character' ? [h.characterId] : []));
  const words = (query: string) =>
    searchGuide(query).flatMap((h) => (h.kind === 'word' ? [h.termId] : []));

  it('gives one list, best first: names and titles, then mentions', () => {
    const hits = searchGuide('drunk');
    expect(hits[0]).toEqual({ kind: 'word', termId: 'drunk' });
    expect(hits[1]).toEqual({ kind: 'character', characterId: 'drunk' });
    expect(searchGuide('dusk')[0]).toEqual({ kind: 'word', termId: 'dusk' });
    expect(characters('dusk')).toEqual(expect.arrayContaining(['sailor', 'innkeeper']));
  });

  it('finds characters by name and what their sheet says, not every note about them', () => {
    const poison = characters('poison');
    expect(poison[0]).toBe('poisoner');
    expect(poison).toEqual(
      expect.arrayContaining(['pukka', 'nodashii', 'vigormortis', 'snakecharmer']),
    );
    for (const id of ['washerwoman', 'empath', 'monk', 'virgin', 'saint']) {
      expect(poison).not.toContain(id);
    }
  });

  it('finds other forms of a word, and other names for it', () => {
    expect(words('madness')).toContain('mad');
    // ...but not lookalikes: the Pit-Hag has "made" a Demon, nothing about madness.
    expect(characters('madness')).not.toContain('pithag');
    expect(words('executions')).toContain('execution');
    expect(words('poisoning')).toContain('poisoned');
    expect(words('registration')).toContain('register');
    expect(words('neighbor')).toContain('neighbours');
    expect(words('sunset')).toContain('dusk');
    expect(words('traveler')).toContain('traveller');
    expect(characters('ft')[0]).toBe('fortuneteller');
    expect(characters('devils advocate')[0]).toBe('devilsadvocate');
    expect(characters('SAILOR')[0]).toBe('sailor');
  });

  it('matches one or two letters only as a whole word', () => {
    // "st" is the Storyteller, not every word with "st" in it.
    expect(searchGuide('st').length).toBeLessThan(searchGuide('storyteller').length + 1);
  });

  it('needs every word, and finds advice and example bags too', () => {
    expect(searchGuide('poisoner info roles drunk zzz')).toEqual([]);
    const vortox = searchGuide('vortox');
    expect(vortox.some((h) => h.kind === 'example' && h.example.title === 'The Vortox')).toBe(true);
    expect(
      searchGuide('mistake').some(
        (h) => h.kind === 'advice' && h.title === 'When you make a mistake',
      ),
    ).toBe(true);
  });

  it('finds how to put the app on a phone', () => {
    const hit = searchGuide('home screen').find((h) => h.kind === 'advice');
    expect(hit?.kind === 'advice' && hit.title).toBe('Put the app on your phone');
  });

  it('shows only the advice that matches, unless the title does', () => {
    const hit = searchGuide('Tinker').find(
      (h) => h.kind === 'advice' && h.title === 'Help the team that’s behind, quietly',
    );
    expect(hit?.kind === 'advice' && hit.points).toHaveLength(1);
  });
});

describe('hints for a bag', () => {
  const TB = 'trouble-brewing';

  it('says when the Poisoner has little to poison', () => {
    const thin = ['chef', 'monk', 'soldier', 'mayor', 'virgin', 'butler', 'poisoner', 'imp'];
    expect(bagHints(TB, thin, 8)).toEqual([expect.stringContaining('little to poison')]);
    const rich = [
      'chef',
      'empath',
      'fortuneteller',
      'mayor',
      'virgin',
      'butler',
      'poisoner',
      'imp',
    ];
    expect(bagHints(TB, rich, 8)).toEqual([]);
  });

  it('says when nobody learns anything, or nothing can be wrong', () => {
    const blind = ['monk', 'soldier', 'mayor', 'virgin', 'slayer', 'butler', 'poisoner', 'imp'];
    expect(bagHints(TB, blind, 8)).toEqual([expect.stringContaining('Nobody learns anything')]);
    const honest = [
      'chef',
      'empath',
      'fortuneteller',
      'monk',
      'virgin',
      'saint',
      'scarletwoman',
      'imp',
    ];
    expect(bagHints(TB, honest, 8)).toEqual([expect.stringContaining('No Poisoner, Spy, Drunk')]);
  });

  it('waits until the bag is full, and leaves Bad Moon Rising’s little info alone', () => {
    expect(bagHints(TB, ['poisoner', 'imp'], 8)).toEqual([]);
    const bmr = ['sailor', 'tealady', 'fool', 'pacifist', 'gossip', 'tinker', 'assassin', 'po'];
    expect(bagHints('bad-moon-rising', bmr, 8)).toEqual([]);
  });
});
