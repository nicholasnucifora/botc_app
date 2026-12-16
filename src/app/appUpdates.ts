import { create } from 'zustand';
import { useNavigation } from './navigation';

const CHECK_MS = 30_000;
const base = import.meta.env.BASE_URL;
type Phase = 'idle' | 'checking' | 'downloading' | 'current' | 'ready' | 'applying' | 'error';
interface UpdateState {
  phase: Phase;
  /** Version successfully downloaded or already activated by another tab. */
  ready: string | null;
  dismissed: string | null;
}
export const useAppUpdate = create<UpdateState>(() => ({
  phase: 'idle',
  ready: null,
  dismissed: null,
}));
const set = useAppUpdate.setState;

export function canOfferUpdate() {
  const { stack, locked } = useNavigation.getState();
  const screen = stack.at(-1)?.name;
  return (
    !locked &&
    (screen === 'home' || screen === 'about' || screen === 'stats' || screen === 'settings')
  );
}

/** A failed download becomes redundant. Never reload on that or on a stalled install. */
export function waitForWorker(worker: ServiceWorker, target: 'installed' | 'activated') {
  return new Promise<void>((resolve, reject) => {
    const finish = (success: boolean) => {
      worker.removeEventListener('statechange', changed);
      clearTimeout(timer);
      if (success) resolve();
      else reject(new Error('Could not finish the app update.'));
    };
    const changed = () => {
      if (worker.state === target || worker.state === 'activated') finish(true);
      else if (worker.state === 'redundant') finish(false);
    };
    const timer = setTimeout(() => finish(false), 60_000);
    worker.addEventListener('statechange', changed);
    changed();
  });
}

/** A version may have been waiting for days. Check again before asking it to take over. */
export async function latestWorker(registration: ServiceWorkerRegistration) {
  if (registration.installing) await waitForWorker(registration.installing, 'installed');
  await registration.update();
  if (registration.installing) await waitForWorker(registration.installing, 'installed');
  // Another tab may have activated it already, leaving only this page to reload.
  return registration.waiting;
}

let registration: Promise<ServiceWorkerRegistration> | undefined;
function register() {
  if (!registration) {
    registration = navigator.serviceWorker
      .register(base + 'sw.js', { scope: base, updateViaCache: 'none' })
      .catch((err: unknown) => {
        registration = undefined;
        throw err;
      });
  }
  return registration;
}

async function published() {
  const response = await fetch(base + 'app-version.json', {
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error('Could not check the app version.');
  const data: unknown = await response.json();
  if (
    !data ||
    typeof data !== 'object' ||
    !('build' in data) ||
    typeof data.build !== 'string' ||
    !data.build
  )
    throw new Error('No published version.');
  return data.build;
}

type Action = 'auto' | 'manual' | 'apply';
let pending: Promise<void> | undefined;
export async function checkAppUpdate(action: Action = 'manual'): Promise<void> {
  // Focusing the window can start a check just before the user presses Update.
  if (pending) {
    if (action === 'auto' || useAppUpdate.getState().phase === 'applying') return;
    return pending.then(() => pending ?? checkAppUpdate(action));
  }
  pending = check(action).finally(() => {
    pending = undefined;
  });
  await pending;
}

async function check(action: Action) {
  const apply = action === 'apply';
  const manual = action !== 'auto';
  const prev = useAppUpdate.getState();
  if (manual) set({ phase: apply ? 'applying' : 'checking', dismissed: null });
  try {
    const build = await published();
    if (build === __BUILD_ID__) {
      set({ ready: null, phase: manual || prev.phase === 'current' ? 'current' : 'idle' });
      return;
    }
    if (!manual && prev.ready === build) return;
    if (!apply) set({ phase: 'downloading' });
    const worker = 'serviceWorker' in navigator ? await latestWorker(await register()) : null;
    if (apply && canOfferUpdate()) {
      if (worker) {
        worker.postMessage({ type: 'SKIP_WAITING' });
        await waitForWorker(worker, 'activated');
      }
      // Don't interrupt a game started while the download was finishing.
      if (canOfferUpdate()) {
        window.location.reload();
        return;
      }
    }
    set({ phase: 'ready', ready: build });
  } catch {
    // Being offline is normal during play. Report errors only when somebody asked.
    if (manual) set({ phase: 'error' });
    else if (useAppUpdate.getState().phase === 'downloading')
      set({ phase: prev.ready ? 'ready' : 'idle' });
    else if (prev.phase === 'current') set({ phase: 'idle' });
  }
}

export function startAppUpdates() {
  if (!import.meta.env.PROD) return;
  if ('serviceWorker' in navigator) void register().catch(() => undefined);
  const auto = () => {
    if (!document.hidden) void checkAppUpdate('auto');
  };
  auto();
  window.setInterval(auto, CHECK_MS);
  window.addEventListener('focus', auto);
  window.addEventListener('online', auto);
  document.addEventListener('visibilitychange', auto);
}
