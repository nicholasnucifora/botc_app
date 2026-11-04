import { beforeEach, describe, expect, it } from 'vitest';
import { useNavigation, type Screen } from './navigation';

const stackAfterForgetting = (stack: Screen[], gameId: string) => {
  useNavigation.setState({ stack });
  useNavigation.getState().forgetGame(gameId);
  return useNavigation.getState().stack;
};

describe('forgetting a deleted game', () => {
  beforeEach(() => useNavigation.setState({ stack: [{ name: 'home' }] }));

  it('goes back to the stats if that is where the review was opened from', () => {
    expect(
      stackAfterForgetting(
        [{ name: 'home' }, { name: 'stats' }, { name: 'recap', gameId: 'g1' }],
        'g1',
      ),
    ).toEqual([{ name: 'home' }, { name: 'stats' }]);
  });

  it('takes out every screen of that game, and only that game', () => {
    expect(
      stackAfterForgetting(
        [{ name: 'home' }, { name: 'game', gameId: 'g1' }, { name: 'recap', gameId: 'g1' }],
        'g1',
      ),
    ).toEqual([{ name: 'home' }]);
    expect(
      stackAfterForgetting([{ name: 'home' }, { name: 'recap', gameId: 'other' }], 'g1'),
    ).toEqual([{ name: 'home' }, { name: 'recap', gameId: 'other' }]);
  });

  it('always leaves somewhere to be', () => {
    expect(stackAfterForgetting([{ name: 'recap', gameId: 'g1' }], 'g1')).toEqual([
      { name: 'home' },
    ]);
  });
});
