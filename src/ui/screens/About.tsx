import { DesignSwitch } from '../components/DesignSwitch';
import { useNavigation } from '../../app/navigation';
import { OFFICIAL_META } from '../../data/characters';
import { CheckForUpdates } from '../components/UpdateBanner';
import { KeepAwakeTips } from '../components/KeepAwake';

export function About() {
  const back = useNavigation((s) => s.back);
  const navigate = useNavigation((s) => s.navigate);

  return (
    <main className="screen">
      <header className="screen-header">
        <button className="back-button" onClick={back} aria-label="Back">
          ‹
        </button>
        <h1>About</h1>
        <DesignSwitch />
      </header>
      <CheckForUpdates />

      <button className="list-button" onClick={() => navigate({ name: 'guide' })}>
        <span className="action-text">
          Storyteller’s guide
          <span className="action-hint">Look anything up, tips, and making a good bag</span>
        </span>
        <span aria-hidden="true">›</span>
      </button>

      <AppInfo />
    </main>
  );
}

/** The same phone advice and credits in Classic About and the Storyteller's guide. */
export function AppInfo() {
  const dataDate = new Date(OFFICIAL_META.fetchedAt).toLocaleDateString();
  return (
    <>
      <section
        className="card phone-tips"
        style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
      >
        <h2 className="rule" style={{ margin: 0 }}>
          Keep your phone awake
        </h2>
        <p className="muted" style={{ margin: 0 }}>
          The app keeps the screen on at night and while the day's timer runs, but battery saving
          can stop it. If the screen turns off, the timer can't sound its alarm and the grimoire
          hides itself. Check your phone settings before a game.
        </p>
        <KeepAwakeTips phone="other" />
      </section>

      <section className="card app-credits">
        <h2 className="rule">About The Grim Hour</h2>
        <p style={{ marginTop: 0 }}>
          An unofficial, fan-made Storyteller tool. It is not affiliated with or endorsed by The
          Pandemonium Institute.
        </p>
        <p>
          Blood on the Clocktower is a trademark of Steven Medway and The Pandemonium Institute.
          Character names, abilities and artwork © The Pandemonium Institute, used under the{' '}
          <a
            href="https://bloodontheclocktower.com/pages/community-created-content-policy"
            style={{ color: 'var(--accent)' }}
          >
            Community Created Content Policy
          </a>
          .
        </p>
        <img
          src={`${import.meta.env.BASE_URL}ccc-logo.png`}
          alt="Community Created Content"
          style={{ maxWidth: 200, width: '100%', height: 'auto' }}
        />
      </section>

      <section className="card muted app-build" style={{ fontSize: '0.9rem' }}>
        <div>
          App version {__APP_VERSION__} ({__BUILD_ID__})
        </div>
        <div>
          Character data from {dataDate}
          {OFFICIAL_META.commit && ` (${OFFICIAL_META.commit.slice(0, 7)})`}
        </div>
      </section>
    </>
  );
}
