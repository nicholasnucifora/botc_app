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
