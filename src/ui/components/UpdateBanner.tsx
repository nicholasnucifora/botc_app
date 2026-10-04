import { useRegisterSW } from 'virtual:pwa-register/react';

/**
 * Offers a new app version when one has downloaded. Updates are never applied automatically,
 * because reloading mid-game would interrupt the Storyteller.
 */
export function UpdateBanner() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (!needRefresh) return null;
  return (
    <div className="update-banner" role="status">
      <span>A new version is ready.</span>
      <button onClick={() => setNeedRefresh(false)}>Later</button>
      <button onClick={() => void updateServiceWorker(true)}>Update</button>
    </div>
  );
}
