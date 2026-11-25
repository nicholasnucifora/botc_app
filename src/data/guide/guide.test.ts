import { describe, expect, it } from 'vitest';
import { legalTeamCounts, sameCounts } from '../../engine/setup/counts';
import { bagCounts } from '../../engine/setup/preparedBags';
import { getCharacter } from '../characters';
import { BAD_MOON_RISING, getScript, SECTS_AND_VIOLETS, TROUBLE_BREWING } from '../scripts';
import { SCRIPT_ADVICE } from './advice';
import { bagHints } from './bagHints';
import { CHARACTER_GUIDE, SCRIPT_TRAVELLERS } from './characters';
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
  it('covers every character on the three scripts and their Travellers, and nothing else', () => {
    const covered = new Set([
      ...SCRIPTS.flatMap((s) => s.characterIds),
      ...Object.values(SCRIPT_TRAVELLERS).flat(),
    ]);
    for (const id of covered) {
      const guide = CHARACTER_GUIDE[id];
      expect(guide?.tip, id).toBeTruthy();
      expect(guide?.run.length, id).toBeGreaterThan(0);
    }
    for (const id of Object.keys(CHARACTER_GUIDE)) expect(covered.has(id), id).toBe(true);
  });

  it('lists each script’s own Travellers', () => {
    expect(Object.keys(SCRIPT_TRAVELLERS)).toEqual(SCRIPTS.map((s) => s.id));
    for (const ids of Object.values(SCRIPT_TRAVELLERS)) {
      for (const id of ids) expect(getCharacter(id).team, id).toBe('traveller');
    }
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
  const kinds = (query: string) => searchGuide(query).map((h) => h.kind);
  const characters = (query: string) =>
    searchGuide(query).flatMap((h) => (h.kind === 'character' ? [h.characterId] : []));

  it('finds a word first, then the characters that mention it', () => {
    const hits = searchGuide('dusk');
    expect(hits[0]).toEqual({ kind: 'word', termId: 'dusk' });
    expect(characters('dusk')).toEqual(expect.arrayContaining(['sailor', 'innkeeper', 'poisoner']));
  });

  it('puts a character whose name matches first, whatever the case or apostrophes', () => {
    expect(characters('devils advocate')[0]).toBe('devilsadvocate');
    expect(characters('SAILOR')[0]).toBe('sailor');
    expect(characters('fortune teller')[0]).toBe('fortuneteller');
  });

  it('needs every word, and finds advice and example bags too', () => {
    expect(kinds('poisoner info roles drunk zzz')).toEqual([]);
    const vortox = searchGuide('vortox');
    expect(vortox.some((h) => h.kind === 'example' && h.example.title === 'The Vortox')).toBe(true);
    const advice = searchGuide('mistake');
    const mistakes = advice.find(
      (h) => h.kind === 'advice' && h.title === 'When you make a mistake',
    );
    expect(mistakes).toBeDefined();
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
