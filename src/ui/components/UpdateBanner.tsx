import { canOfferUpdate, checkAppUpdate, useAppUpdate } from '../../app/appUpdates';
import { useNavigation } from '../../app/navigation';
import { useRedesign } from '../redesign';
import { designPages } from './DesignSwitch';
import { Icon } from './LineIcon';

/** Only the tab that chooses Update reloads. Keep the prompt out of games and handoffs. */
export function UpdateBanner() {
  const { phase, ready, dismissed } = useAppUpdate();
  const safe = useNavigation(canOfferUpdate);
  if (!safe || !ready || ready === dismissed) return null;
  const busy = phase === 'downloading' || phase === 'applying' || phase === 'checking';
  return (
    <div className="update-banner" role="status">
      <span>
        {phase === 'error' ? 'Update failed. Try again.' : busy ? 'Updating…' : 'App update ready'}
      </span>
      {!busy && <button onClick={() => useAppUpdate.setState({ dismissed: ready })}>Later</button>}
      <button className="primary" disabled={busy} onClick={() => void checkAppUpdate('apply')}>
        {phase === 'error' ? 'Retry' : 'Update'}
      </button>
    </div>
  );
}

/** Open the isolated examples on this site. The phone's Back gesture returns to Home. */
export function HomeTools() {
  return (
    <div className="row home-tools">
      <CheckForUpdates />
      <PreviewLink />
    </div>
  );
}

export function PreviewLink() {
  return (
    <a className="preview-link" href={`${import.meta.env.BASE_URL}preview/`}>
      <Icon name="eye" size={18} />
      Design preview
    </a>
  );
}

export function CheckForUpdates() {
  const newLook = useRedesign();
  const home = useNavigation((s) => s.stack.at(-1)?.name === 'home');
  const { phase, ready } = useAppUpdate();
  if (!import.meta.env.PROD) return null;
  const live = 'botc-storyteller.pages.dev';
  const site =
    location.hostname === live ? 'Live' : location.hostname.endsWith('.' + live) ? 'Test' : null;
  const busy = phase === 'downloading' || phase === 'applying' || phase === 'checking';
  const prompt = !!ready;
  return (
    <div className="app-version">
      <div className="row">
        <span className="muted">
          {site && site + ' · '}App {__BUILD_ID__}
        </span>

        <button
          className="quiet-link"
          disabled={busy}
          onClick={() => void checkAppUpdate(prompt ? 'apply' : 'manual')}
        >
          <span aria-hidden="true">↻ </span>
          {phase === 'checking'
            ? 'Checking…'
            : phase === 'downloading'
              ? 'Downloading…'
              : phase === 'applying'
                ? 'Updating…'
                : prompt
                  ? 'Update now'
                  : 'Check for updates'}
        </button>
      </div>
      <span role="status">
        {phase === 'current'
          ? site === 'Test'
            ? 'This test site is up to date.'
            : 'This app is up to date.'
          : phase === 'error'
            ? 'Couldn’t check for updates. Check your connection and try again.'
            : ready && !busy
              ? `Version ${ready} is ready.`
              : newLook && home && !busy
                ? 'New design on ' + designPages + '.'
                : ''}
      </span>
    </div>
  );
}
