import { useNavigation } from '../../app/navigation';
import { OFFICIAL_META } from '../../data/characters';

export function About() {
  const back = useNavigation((s) => s.back);
  const dataDate = new Date(OFFICIAL_META.fetchedAt).toLocaleDateString();

  return (
    <main className="screen">
      <header className="screen-header">
        <button className="back-button" onClick={back} aria-label="Back">
          ‹
        </button>
        <h1>About</h1>
      </header>

      <section className="card">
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

      <section className="card muted" style={{ fontSize: '0.9rem' }}>
        <div>
          App version {__APP_VERSION__} ({__BUILD_ID__})
        </div>
        <div>
          Character data from {dataDate}
          {OFFICIAL_META.commit && ` (${OFFICIAL_META.commit.slice(0, 7)})`}
        </div>
      </section>
    </main>
  );
}
