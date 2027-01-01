import { describe, expect, it } from 'vitest';
import { savedStack, type Screen } from './navigation';

const reopened = (stack: unknown) => savedStack(JSON.stringify(stack));

describe('reopening the app where it was', () => {
  it('goes back to the screens that were open, the guide over a game included', () => {
    const stacks: Screen[][] = [
      [{ name: 'home' }, { name: 'stats' }, { name: 'recap', gameId: 'g1' }],
      [{ name: 'home' }, { name: 'recap', gameId: 'g1' }, { name: 'recapSteps', gameId: 'g1' }],
      [{ name: 'home' }, { name: 'move', gameId: 'g1', hostId: 'h2' }],
      [{ name: 'home' }, { name: 'guide' }],
      [
        { name: 'home' },
        { name: 'characterGuide', characterId: 'recluse', scriptId: 'custom-mix' },
      ],
      [
        { name: 'home' },
        { name: 'game', gameId: 'g1' },
        { name: 'guide', open: 'characters', scriptId: 'trouble-brewing' },
        { name: 'characterGuide', characterId: 'djinn' },
      ],
      [{ name: 'home' }, { name: 'setup', gameId: 'g1', step: 'grimoire' }],
    ];
    for (const stack of stacks) expect(reopened(stack)).toEqual(stack);
  });

  it('starts at home if what was saved makes no sense', () => {
    const home = [{ name: 'home' }];
    expect(savedStack(null)).toEqual(home);
    expect(savedStack('not json')).toEqual(home);
    expect(reopened([])).toEqual(home);
    expect(reopened([{ name: 'home' }, { name: 'somewhere else' }])).toEqual(home);
    expect(reopened([{ name: 'recap' }])).toEqual(home);
    expect(reopened([{ name: 'move', gameId: 'g1' }])).toEqual(home);
    expect(reopened([{ name: 'guide', open: 3 }])).toEqual(home);
    expect(reopened([{ name: 'characterGuide', characterId: 'missing' }])).toEqual(home);
    expect(reopened([{ name: 'characterGuide', characterId: 3 }])).toEqual(home);
    expect(reopened([{ name: 'characterGuide', characterId: 'imp', scriptId: 3 }])).toEqual(home);
    expect(reopened([{ name: 'setup', gameId: 'g1', step: 'nowhere' }])).toEqual(home);
  });
});
