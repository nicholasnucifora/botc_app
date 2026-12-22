import { describe, expect, it } from 'vitest';
import { useSettings } from './settings';

describe("the next game's Storyteller, shared with the group", () => {
  it('comes from another device as someone on the list, or null for nobody yet', () => {
    useSettings.getState().applyRemote({ storyteller: 'josh' });
    expect(useSettings.getState().storyteller).toBe('josh');
    useSettings.getState().applyRemote({ storyteller: null });
    expect(useSettings.getState().storyteller).toBeNull();
  });

  it("ignores anything else, and a host that hasn't chosen since it was shared has nothing", () => {
    useSettings.getState().applyRemote({ storyteller: 42 });
    expect(useSettings.getState().storyteller).toBeUndefined();
    useSettings.getState().applyRemote({ timer: {} });
    expect(useSettings.getState().storyteller).toBeUndefined();
  });

  it('signing someone up, or nobody, is kept', () => {
    useSettings.getState().setStoryteller('mia');
    expect(useSettings.getState().storyteller).toBe('mia');
    useSettings.getState().setStoryteller(null);
    expect(useSettings.getState().storyteller).toBeNull();
  });
});
it('keeps a clean house rule library for just the current location', () => {
  const { applyRemote, rememberHouseRule } = useSettings.getState();
  applyRemote({ houseRules: [null, ' ', 'First rule', 'First rule', 'a'.repeat(601)] });
  rememberHouseRule('  First rule  ');
  rememberHouseRule('Second rule');
  expect(useSettings.getState().houseRules).toEqual(['Second rule', 'First rule']);
  applyRemote({ houseRules: ['Elsewhere'] });
  expect(useSettings.getState().houseRules).toEqual(['Elsewhere']);
  applyRemote({});
  expect(useSettings.getState().houseRules).toEqual([]);
});

describe('Storytellers who keep their phone awake', () => {
  it('are remembered once each, and only names come from other devices', () => {
    useSettings.getState().applyRemote({ keepAwakeDone: ['josh', 3, null] });
    expect(useSettings.getState().keepAwakeDone).toEqual(['josh']);
    useSettings.getState().markKeepAwakeDone('mia');
    useSettings.getState().markKeepAwakeDone('mia');
    expect(useSettings.getState().keepAwakeDone).toEqual(['josh', 'mia']);
  });
});
