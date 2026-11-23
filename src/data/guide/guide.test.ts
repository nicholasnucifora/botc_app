import { describe, expect, it } from 'vitest';
import { getCharacter } from '../characters';
import { BAD_MOON_RISING, SECTS_AND_VIOLETS, TROUBLE_BREWING } from '../scripts';
import { CHARACTER_TIPS, SCRIPT_ADVICE } from './advice';
import { bagHints } from './bagHints';
import { splitTerms, TERMS, TERM_GROUPS, type TermScope } from './terms';

const SCRIPTS = [TROUBLE_BREWING, BAD_MOON_RISING, SECTS_AND_VIOLETS];

/** The dotted words in a text, in order. */
const dotted = (text: string, scope: TermScope = 'ability') =>
  splitTerms(text, scope).flatMap((p) => (p.termId ? [`${p.termId}:${p.text}`] : []));

describe('the words', () => {
  it('each word is listed once, under a group, and written one way only', () => {
    expect(new Set(TERMS.map((t) => t.id)).size).toBe(TERMS.length);
    const groups = new Set(TERM_GROUPS.map((g) => g.id));
    for (const term of TERMS) expect(groups.has(term.group)).toBe(true);
    const forms = TERMS.flatMap((t) => (t.forms ?? []).map((f) => f.toLowerCase()));
    expect(new Set(forms).size).toBe(forms.length);
  });

  it('dots the words in an ability, each the first time it comes up', () => {
    expect(
      dotted(
        "Each night, choose an alive player: either you or they are drunk until dusk. You can't die.",
      ),
    ).toEqual(['drunk:drunk', 'dusk:dusk']);
    expect(
      dotted(
        'Each night*, choose a player: they die. If you kill yourself this way, a Minion becomes the Imp.',
      ),
    ).toEqual(['night-star:night*', 'minion:Minion']);
    expect(dotted('There are extra Outsiders in play. [+2 Outsiders]')).toEqual([
      'outsider:Outsiders',
      'in-play:in play',
      'setup:[+2 Outsiders]',
    ]);
    expect(
      dotted(
        'Each night, choose a player & a good character: they are “mad” they are this character tomorrow, or might be executed.',
      ),
    ).toEqual(['mad:“mad”', 'might:might', 'execution:executed']);
    // Once only, and the longest way of writing it wins.
    expect(dotted('Drunk, then drunk again. You register as evil.')).toEqual([
      'drunk:Drunk',
      'register:register as',
    ]);
  });

  it('never dots part of a word', () => {
    expect(dotted('The Poisoner is dusky, unmad and made safely.')).toEqual([]);
  });

  it('dots fewer words in the app’s own messages', () => {
    expect(dotted('Maggie is poisoned tonight and tomorrow (until dusk).', 'app')).toEqual([
      'poisoned:poisoned',
      'dusk:dusk',
    ]);
    // "Might" and character types are everyday words in the app's messages.
    expect(dotted('The Recluse might register as the Demon (your call).', 'app')).toEqual([
      'register:register as',
      'your-call:your call',
    ]);
  });

  it('keeps every word of the text, in order', () => {
    const text = 'If you die by execution, your team loses. Each night*: dusk to dawn.';
    expect(
      splitTerms(text, 'ability')
        .map((p) => p.text)
        .join(''),
    ).toBe(text);
  });

  it('can carry on across the pieces of one message', () => {
    const used = new Set<string>();
    expect(splitTerms('drunk until dusk', 'app', used).filter((p) => p.termId)).toHaveLength(2);
    expect(splitTerms('still drunk at dusk', 'app', used).filter((p) => p.termId)).toEqual([]);
  });
});

describe('the advice', () => {
  it('has a tip for every character on the three scripts, and none for anything else', () => {
    const onScripts = new Set(SCRIPTS.flatMap((s) => s.characterIds));
    for (const id of onScripts) expect(CHARACTER_TIPS[id], id).toBeTruthy();
    for (const id of Object.keys(CHARACTER_TIPS)) expect(onScripts.has(id), id).toBe(true);
  });

  it('has a part for each script, and its first bag is a real one', () => {
    expect(SCRIPT_ADVICE.map((a) => a.scriptId)).toEqual(SCRIPTS.map((s) => s.id));
    const tb = SCRIPT_ADVICE.find((a) => a.scriptId === 'trouble-brewing')!;
    const bag = tb.firstBag!;
    expect(bag.characterIds).toHaveLength(8);
    for (const id of bag.characterIds) expect(TROUBLE_BREWING.characterIds).toContain(id);
    // The Drunk thinks they're a Townsfolk that isn't in the bag.
    expect(getCharacter(bag.drunkBelieves!).team).toBe('townsfolk');
    expect(bag.characterIds).not.toContain(bag.drunkBelieves);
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
