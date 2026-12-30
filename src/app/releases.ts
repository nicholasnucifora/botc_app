// Shared release checks have no dependencies on a host, saved game or navigation.
const CHECK_MS = 30_000;
const base = import.meta.env.BASE_URL;
let registration: Promise<ServiceWorkerRegistration> | undefined;
export function register() {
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

export async function published() {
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

export function watchReleases(check: () => void) {
  if (!import.meta.env.PROD) return;
  if ('serviceWorker' in navigator) void register().catch(() => undefined);
  const auto = () => {
    if (!document.hidden) check();
  };
  auto();
  const interval = window.setInterval(auto, CHECK_MS);
  window.addEventListener('focus', auto);
  window.addEventListener('online', auto);
  document.addEventListener('visibilitychange', auto);
  return () => {
    window.clearInterval(interval);
    window.removeEventListener('focus', auto);
    window.removeEventListener('online', auto);
    document.removeEventListener('visibilitychange', auto);
  };
}
