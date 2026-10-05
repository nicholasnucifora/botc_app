import { useEffect, useState, type FormEvent } from 'react';
import { useFriends } from '../../app/friends';
import { useNavigation } from '../../app/navigation';
import type { Friend } from '../../app/persistence/db';
import { useSettings } from '../../app/settings';
import { useLongPress } from '../hooks/useLongPress';

/**
 * Everyone the Storyteller plays with, in two columns: playing tonight and not. Tap a name to
 * move it across; hold a name to rename or remove it.
 */
export function PlayersScreen() {
  const back = useNavigation((s) => s.back);
  const { friends, load, add, setActive, error } = useFriends();
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<Friend | null>(null);
  const storytellerName = useSettings((s) => s.storytellerName);
  const setStorytellerName = useSettings((s) => s.setStorytellerName);

  useEffect(() => {
    if (friends === null) void load();
  }, [friends, load]);

  const list = friends ?? [];
  const on = list.filter((f) => f.active);
  const off = list.filter((f) => !f.active);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    add(trimmed);
    setName('');
  };

  return (
    <main className="screen">
      <header className="screen-header">
        <button className="back-button" onClick={back} aria-label="Back">
          ‹
        </button>
        <h1 className="grow">Players</h1>
      </header>
      <label className="row" style={{ gap: 10 }}>
        <span className="muted" style={{ whiteSpace: 'nowrap' }}>
          Storyteller
        </span>
        <input
          className="text-input grow"
          value={storytellerName}
          onChange={(e) => setStorytellerName(e.target.value)}
          placeholder="Who's storytelling?"
          autoCapitalize="words"
          autoComplete="off"
        />
      </label>
      <p className="muted" style={{ margin: 0, fontSize: '0.9rem' }}>
        Tap a name to move it across. Hold a name to rename or remove it.
      </p>
      {error && <p className="issue error">Couldn't save your player list: {error}</p>}

      <div className="friend-columns">
        <Column
          title={`Playing tonight (${on.length})`}
          friends={on}
          active
          onTap={(f) => setActive(f.id, false)}
          onHold={setEditing}
        />
        <Column
          title={`Not playing (${off.length})`}
          friends={off}
          active={false}
          onTap={(f) => setActive(f.id, true)}
          onHold={setEditing}
        />
      </div>

      <div className="row">
        <button className="grow" onClick={() => off.forEach((f) => setActive(f.id, true))}>
          Everyone in
        </button>
        <button className="grow" onClick={() => on.forEach((f) => setActive(f.id, false))}>
          Everyone out
        </button>
      </div>

      <form className="row" onSubmit={submit}>
        <input
          className="text-input grow"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Add a player"
          autoCapitalize="words"
          autoComplete="off"
          enterKeyHint="done"
          aria-label="New player's name"
        />
        <button type="submit">Add</button>
      </form>

      {editing && <EditFriend friend={editing} onClose={() => setEditing(null)} />}
    </main>
  );
}

function Column(props: {
  title: string;
  friends: Friend[];
  active: boolean;
  onTap: (friend: Friend) => void;
  onHold: (friend: Friend) => void;
}) {
  return (
    <section className={`friend-column${props.active ? ' on' : ''}`}>
      <h2 className="section-title" style={{ margin: '0 0 2px' }}>
        {props.title}
      </h2>
      {props.friends.map((f) => (
        <FriendName key={f.id} friend={f} onTap={props.onTap} onHold={props.onHold} />
      ))}
    </section>
  );
}

function FriendName({
  friend,
  onTap,
  onHold,
}: {
  friend: Friend;
  onTap: (friend: Friend) => void;
  onHold: (friend: Friend) => void;
}) {
  const press = useLongPress(
    () => onTap(friend),
    () => onHold(friend),
  );
  return (
    <button className="friend-name" {...press} aria-label={`${friend.name} (hold to edit)`}>
      {friend.name}
    </button>
  );
}

function EditFriend({ friend, onClose }: { friend: Friend; onClose: () => void }) {
  const rename = useFriends((s) => s.rename);
  const remove = useFriends((s) => s.remove);
  const [name, setName] = useState(friend.name);
  const [confirming, setConfirming] = useState(false);

  const save = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed && trimmed !== friend.name) rename(friend.id, trimmed);
    onClose();
  };

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label={`Edit ${friend.name}`}>
      <div className="overlay-header">
        <div className="grow" style={{ fontWeight: 600 }}>
          {friend.name}
        </div>
        <button onClick={onClose}>Cancel</button>
      </div>
      <form className="overlay-body" onSubmit={save}>
        <input
          className="text-input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
          autoCapitalize="words"
          aria-label="Name"
        />
        <button type="submit" className="primary">
          Save
        </button>
        {confirming ? (
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span>Remove {friend.name} from your list? Past games keep their name.</span>
            <div className="row">
              <button type="button" className="grow" onClick={() => setConfirming(false)}>
                Keep
              </button>
              <button
                type="button"
                className="grow danger-text"
                onClick={() => {
                  remove(friend.id);
                  onClose();
                }}
              >
                Remove
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="danger-text" onClick={() => setConfirming(true)}>
            Remove from list
          </button>
        )}
      </form>
    </div>
  );
}
