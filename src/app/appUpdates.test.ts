import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  canOfferUpdate,
  checkAppUpdate,
  latestWorker,
  useAppUpdate,
  waitForWorker,
} from './appUpdates';
import { useNavigation } from './navigation';

function worker(state: ServiceWorkerState) {
  return Object.assign(new EventTarget(), {
    state,
    postMessage: vi.fn(),
  }) as unknown as ServiceWorker;
}
function change(sw: ServiceWorker, state: ServiceWorkerState) {
  Object.assign(sw, { state });
  sw.dispatchEvent(new Event('statechange'));
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  useAppUpdate.setState(useAppUpdate.getInitialState());
  useNavigation.setState(useNavigation.getInitialState());
});

describe('app updates', () => {
  it('checks again even with an older download waiting and waits for its replacement', async () => {
    const old = worker('installed');
    const next = worker('installing');
    const reg = {
      installing: null as ServiceWorker | null,
      waiting: old,
      update: vi.fn(async () => {
        reg.installing = next;
      }),
    };
    const checking = latestWorker(reg as unknown as ServiceWorkerRegistration);
    await Promise.resolve();
    expect(reg.update).toHaveBeenCalledOnce();
    expect(old.postMessage).not.toHaveBeenCalled();
    reg.waiting = next;
    reg.installing = null;
    change(next, 'installed');
    expect(await checking).toBe(next);
  });
  it('does not treat a failed or stalled installation as ready', async () => {
    vi.useFakeTimers();
    const sw = worker('installing');
    const result = waitForWorker(sw, 'installed');
    change(sw, 'redundant');
    await expect(result).rejects.toThrow();
    const stuck = waitForWorker(worker('activating'), 'activated');
    vi.advanceTimersByTime(60000);
    await expect(stuck).rejects.toThrow();
  });
  it('reserves the prompt for safe screens, including Stats, without interrupting play', () => {
    useNavigation.setState({ stack: [{ name: 'stats' }] });
    expect(canOfferUpdate()).toBe(true);
    useNavigation.setState({ locked: true });
    expect(canOfferUpdate()).toBe(false);
    useNavigation.setState({ locked: false, stack: [{ name: 'game', gameId: 'g' }] });
    expect(canOfferUpdate()).toBe(false);
  });
  it('keeps automatic failures quiet and tells the user when a manual check failed', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    await checkAppUpdate('auto');
    expect(useAppUpdate.getState().phase).toBe('idle');
    await checkAppUpdate();
    expect(useAppUpdate.getState().phase).toBe('error');
  });
  it('honours a tap while a focus check is still running', async () => {
    const fetch = vi.fn().mockImplementation(async () => Response.json({ build: __BUILD_ID__ }));
    vi.stubGlobal('fetch', fetch);
    const focus = checkAppUpdate('auto');
    const tap = checkAppUpdate('manual');
    await Promise.all([focus, tap]);
    expect(useAppUpdate.getState().phase).toBe('current');
  });
  it('checks the published build outside the cache and obeys Later until a different version arrives', async () => {
    const fetch = vi.fn().mockImplementation(async () => Response.json({ build: 'next' }));
    vi.stubGlobal('fetch', fetch);
    vi.stubGlobal('navigator', {});
    useAppUpdate.setState({ dismissed: 'next' });
    await checkAppUpdate('auto');
    expect(fetch).toHaveBeenCalledWith(
      '/app-version.json',
      expect.objectContaining({ cache: 'no-store' }),
    );
    expect(useAppUpdate.getState()).toMatchObject({ ready: 'next', dismissed: 'next' });
    fetch.mockResolvedValueOnce(Response.json({ build: 'newer' }));
    await checkAppUpdate('auto');
    expect(useAppUpdate.getState()).toMatchObject({ ready: 'newer', dismissed: 'next' });
  });
});
