import { CheckForUpdates } from '../components/UpdateBanner';
import { answerInstall } from '../../app/install';
import { HoldButton } from '../components/HoldButton';
import { InstallSteps } from '../components/InstallSteps';

/**
 * The first thing a phone sees in the browser: how to put the app on its home screen. "I've
 * done that", or hold to skip it; either way it isn't asked again on this phone. The steps are
 * in the Storyteller's guide too.
 */
export function InstallScreen({ onDone }: { onDone: () => void }) {
  const answer = (choice: 'done' | 'skipped') => {
    answerInstall(choice);
    onDone();
  };
  return (
    <main className="screen install-screen">
      <header className="install-header">
        <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="" width={56} height={56} />
        <div className="grow home-title">
          <h1>The Grim Hour</h1>
          <p className="muted" style={{ margin: 0 }}>
            Add to your home screen
          </p>
        </div>
      </header>
      <CheckForUpdates />
      <section className="card">
        <InstallSteps />
      </section>
      <div className="install-actions">
        <button className="primary" onClick={() => answer('done')}>
          I’ve done that
        </button>
        <HoldButton label="Hold to skip this" onComplete={() => answer('skipped')} />
        <p className="muted" style={{ margin: 0, fontSize: '0.85rem', textAlign: 'center' }}>
          It’s in the Storyteller’s guide too, if you want it later.
        </p>
      </div>
    </main>
  );
}
