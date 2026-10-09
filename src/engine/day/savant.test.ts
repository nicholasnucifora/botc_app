import { describe, expect, it } from 'vitest';
import { buildGame } from '../testing/builders';
import { savantStatements } from './savant';

const state = buildGame(
  [
    ['Ann', 'savant'],
    ['Ben', 'dreamer'],
    ['Cat', 'witch'],
    ['Dan', 'vortox'],
    ['Eve', 'klutz'],
    ['Fin', 'oracle'],
    ['Gus', 'clockmaker'],
  ],
  [],
  'sects-and-violets',
);

describe('Savant statements', () => {
  it('works out true and false statements from the grimoire', () => {
    let seed = 0;
    const random = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    const ideas = savantStatements(state, 'ann', random);
    expect(ideas.true).toContain('There are 2 evil players alive.');
    expect(ideas.true).toContain('There is 1 Outsider in play.');
    expect(ideas.true).toContain('Two evil players are sitting next to each other.');
    expect(ideas.false).toContain('No two evil players are sitting next to each other.');
    expect(ideas.true).toContain('Cat is a Minion.');
    expect(ideas.false.some((s) => /^There (is|are) \d evil/.test(s))).toBe(true);
    // Never names the Demon outright.
    expect([...ideas.true, ...ideas.false].some((s) => /is the Demon/.test(s))).toBe(false);
  });
});
