/** How to get a game saved by a newer version of the app on another phone. */
export const UPDATE_TO_OPEN = 'To open it, close the app, open it again and tap Update';

/**
 * A game that can't be opened: it isn't on this device any more, or it was saved by a newer
 * version of the app (on another phone) than this one.
 */
export function NotOpened({
  why,
  onHome,
}: {
  why: 'missing' | 'unreadable';
  /** Left out where a player might be holding the phone. */
  onHome?: () => void;
}) {
  return (
    <main className="screen">
      {why === 'missing' ? (
        <p className="card">This game isn't on this device any more.</p>
      ) : (
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <strong>This game was saved by a newer version of the app.</strong>
          <span className="muted">{UPDATE_TO_OPEN}.</span>
        </div>
      )}
      {onHome && <button onClick={onHome}>Home</button>}
    </main>
  );
}
