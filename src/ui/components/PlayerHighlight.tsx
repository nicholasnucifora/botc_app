import { useHighlightedPlayer } from '../hooks/useHighlightedPlayer';
import { useState } from 'react';
import { useFriends } from '../../app/friends';
import { viewingOnly } from '../../app/hostSession';
import { usePlayerHighlight } from '../../app/playerHighlight';
import { Avatar } from './Avatar';
import { Sheet } from './Sheet';
import { Icon } from './LineIcon';
import type { Friend } from '../../app/persistence/db';

function Face({ friend }: { friend: Friend }) {
  return <Avatar name={friend.name} size={31} {...(friend.photo && { photo: friend.photo })} />;
}
export function PlayerHighlight() {
  const chosen = useHighlightedPlayer();
  const choose = usePlayerHighlight((s) => s.choose);
  const friends = useFriends((s) => s.friends);
  const [open, show] = useState(false);
  const [query, search] = useState('');
  if (!viewingOnly() || !friends?.length) return null;
  const close = () => {
    show(false);
    search('');
  };
  const select = (id: string | null) => {
    choose(id);
    close();
  };
  const matches = friends.filter((f) => f.name.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <>
      <button
        className="my-name"
        aria-label={
          chosen ? `Change your name selection, currently ${chosen.name}` : 'Choose your name'
        }
        aria-haspopup="dialog"
        onClick={() => show(true)}
      >
        {chosen ? <Face friend={chosen} /> : <Icon name="people" />}
        <span>
          {chosen ? (
            <>
              <strong>{chosen.name}</strong> · You
            </>
          ) : (
            'Choose your name'
          )}
        </span>
        <small>{chosen ? 'Change' : 'Highlight my stats'}</small>
        <Icon name="next" size={16} />
      </button>
      {open && (
        <Sheet label="Choose your name" title="Choose your name" onClose={close}>
          <p>Highlights your stats on this device at this location. Your RSVP stays the same.</p>
          {friends.length > 8 && (
            <input
              type="search"
              className="text-input"
              aria-label="Find your name"
              placeholder="Find your name"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          )}
          <div className="my-name-list">
            {matches.map((f) => (
              <button key={f.id} onClick={() => select(f.id)} aria-pressed={chosen?.id === f.id}>
                <Face friend={f} />
                <span>{f.name}</span>
                {chosen?.id === f.id && <Icon name="check" />}
              </button>
            ))}
            {!matches.length && <p>No matching names.</p>}
          </div>
          {chosen && (
            <button className="forget-name" onClick={() => select(null)}>
              Clear my choice
            </button>
          )}
        </Sheet>
      )}
    </>
  );
}
