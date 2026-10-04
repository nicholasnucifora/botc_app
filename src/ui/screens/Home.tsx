import { useNavigation } from '../../app/navigation';
import { SCRIPT_LISTINGS } from '../../data/scripts';

export function Home() {
  const navigate = useNavigation((s) => s.navigate);

  return (
    <main className="screen">
      <header className="screen-header">
        <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="" width={48} height={48} />
        <div>
          <h1>Storyteller</h1>
          <p className="muted" style={{ margin: 0 }}>
            Blood on the Clocktower companion
          </p>
        </div>
      </header>

      <section>
        <h2 className="section-title">New game</h2>
        <ul className="list">
          {SCRIPT_LISTINGS.map((listing) => (
            <li key={listing.id}>
              {listing.status === 'ready' ? (
                <button
                  className="list-button"
                  onClick={() => navigate({ name: 'script', scriptId: listing.id })}
                >
                  <span>{listing.name}</span>
                  <span aria-hidden="true">›</span>
                </button>
              ) : (
                <div className="list-button card muted">
                  <span>{listing.name}</span>
                  <span className="badge">Coming later</span>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="section-title">Saved games</h2>
        <p className="card muted" style={{ margin: 0 }}>
          No saved games yet.
        </p>
      </section>

      <button onClick={() => navigate({ name: 'about' })}>About</button>
    </main>
  );
}
