import { usePageLayout } from '../hooks/usePageLayout';
import { PageHeading } from '../components/PageLayouts';
import { useHighlightedPlayer } from '../hooks/useHighlightedPlayer';
import { PlayerHighlight } from '../components/PlayerHighlight';
import { Icon } from '../components/LineIcon';
import { DesignSwitch } from '../components/DesignSwitch';
import { useEffect, useState, type ReactNode, type FormEvent } from 'react';
import { useFriends } from '../../app/friends';
import { Avatar } from '../components/Avatar';
import { PhotoFramer } from '../components/PhotoFramer';
import { PhotoSources } from '../components/PhotoSources';
import { viewingOnly } from '../../app/hostSession';
import { useNavigation } from '../../app/navigation';
import type { Friend } from '../../app/persistence/db';
import { bagsOf, usePreparedBags } from '../../app/preparedBags';
import { useStoryteller } from '../../app/storyteller';
import { Sheet } from '../components/Sheet';
import { StorytellerSheet } from '../components/StorytellerChoices';
import { useLongPress } from '../hooks/useLongPress';

/**
 * Everyone the group plays with: who's said they're coming to the next game, and
 * who hasn't. It's shared, so anyone can see who's coming (and Storytellers can prepare bags for
 * that many). Tap a name to change attendance; hold a name to rename or remove it. Once the group
 * has finished playing, the list is cleared for next time. The Storyteller is one of them, in
 * their own box at the top: they've no seat, so they're in neither column while storytelling.
 */
export function PlayersScreen() {
  const { modern, layout, picker } = usePageLayout('players');
  const me = useHighlightedPlayer();
  const back = useNavigation((s) => s.back);
  const { friends, load, add, setActive, error } = useFriends();
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<Friend | null>(null);
  const [choosing, setChoosing] = useState(false);
  /** Asking whether they've finished playing, before clearing the list. */
  const [finishing, setFinishing] = useState(false);
  const shared = useStoryteller();
  // Just looking (no password): who's coming and photos can be changed, and nothing else.
  const viewing = viewingOnly();
  // The Storyteller is in the host's settings, which aren't shown without the password.
  const storyteller = viewing ? null : shared;

  useEffect(() => {
    if (friends === null) void load();
  }, [friends, load]);

  const list = (friends ?? []).filter((f) => f.id !== storyteller?.id);
  const on = list.filter((f) => f.active);
  const off = list.filter((f) => !f.active);

  const paired = layout === 'Checklist' || layout === 'Gallery';
  const actions = {
    layout,
    mine: modern ? me?.id : undefined,
    onTap: (friend: Friend) => setActive(friend.id, !friend.active),
    onHold: setEditing,
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    add(trimmed);
    setName('');
  };

  return (
    <main className={modern ? 'screen redesigned roll' : 'screen'} data-layout={layout}>
      {modern ? (
        <>
          <PageHeading title="Players" back={back} />
          {picker}
          {viewing && <PlayerHighlight />}
        </>
      ) : (
        <header className="screen-header">
          <button className="back-button" onClick={back} aria-label="Back">
            ‹
          </button>
          <h1 className="grow">Players</h1>
          <DesignSwitch />
        </header>
      )}
      {!viewing && (
        <section>
          <h2 className="section-title" style={{ margin: '0 0 6px' }}>
            Storyteller
          </h2>
          <StorytellerBox
            storyteller={storyteller}
            onTap={() => setChoosing(true)}
            onHold={setEditing}
          />
        </section>
      )}
      {modern ? (
        <p className="roll-tip">
          <Icon name="edit" size={16} />
          <span>
            Tap a name to change attendance. <strong>Press and hold</strong>{' '}
            {viewing ? 'to change a photo.' : 'to change a photo, rename or remove a player.'}
          </span>
        </p>
      ) : (
        <p className="muted" style={{ margin: 0, fontSize: '0.9rem' }}>
          {viewing
            ? "Tap a name when they say they're coming (or not). Hold a name to change their photo."
            : "Tap a name when they say they're coming (or not). Hold a name to rename or remove it."}
        </p>
      )}
      {error && <p className="issue error">Couldn't save your player list: {error}</p>}

      <div className="friend-columns">
        {paired ? (
          <Column
            title={
              <>
                <span>
                  <span className="rsvp-mark">
                    <Icon name="check" size={12} />
                  </span>
                  Coming ({on.length})
                </span>
                <span>
                  <span className="rsvp-mark" />
                  Not coming ({off.length})
                </span>
              </>
            }
            friends={list}
            {...actions}
          />
        ) : (
          <>
            <Column title={`Coming (${on.length})`} friends={on} active {...actions} />
            <Column
              title={`Not coming (${off.length})`}
              friends={off}
              active={false}
              {...actions}
            />
          </>
        )}
      </div>

      {!viewing && (
        <div className="row">
          <button className="grow" onClick={() => off.forEach((f) => setActive(f.id, true))}>
            Everyone's coming
          </button>
          <button
            className="grow"
            onClick={() => setFinishing(true)}
            disabled={on.length === 0}
            style={{ opacity: on.length === 0 ? 0.5 : 1 }}
          >
            Finished: clear the list
          </button>
        </div>
      )}

      {!viewing && (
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
      )}

      {choosing && (
        <StorytellerSheet
          allowUnknown
          onChosen={() => setChoosing(false)}
          onClose={() => setChoosing(false)}
        />
      )}
      {editing && (
        <EditFriend friend={editing} photoOnly={viewing} onClose={() => setEditing(null)} />
      )}
      {finishing && (
        <Sheet label="Finished playing?" onClose={() => setFinishing(false)}>
          <h2>Finished playing?</h2>
          <p className="muted" style={{ margin: 0 }}>
            Everyone comes off the list, ready for people to say they're coming next time.
            {storyteller && ` ${storyteller.name} stays the Storyteller.`} Only do this after the
            last game, not between games.
          </p>
          <button
            className="primary"
            onClick={() => {
              on.forEach((f) => setActive(f.id, false));
              setFinishing(false);
            }}
          >
            Clear the list
          </button>
          <button onClick={() => setFinishing(false)}>Not yet</button>
        </Sheet>
      )}
    </main>
  );
}

/**
 * Who's storytelling the next game (everyone sees it), or Unknown until someone signs up. Tap to
 * choose; hold to edit them, like any other name.
 */
function StorytellerBox({
  storyteller,
  onTap,
  onHold,
}: {
  storyteller: Friend | null;
  onTap: () => void;
  onHold: (friend: Friend) => void;
}) {
  const press = useLongPress(onTap, () => storyteller && onHold(storyteller));
  return (
    <button
      className="friend-name storyteller-box"
      {...press}
      aria-label={
        storyteller
          ? `Storyteller: ${storyteller.name} (tap to change, hold to edit)`
          : 'Storyteller unknown: tap to sign someone up'
      }
    >
      {storyteller ? (
        <>
          <Avatar
            name={storyteller.name}
            {...(storyteller.photo && { photo: storyteller.photo })}
            size={28}
          />
          <span className="grow">{storyteller.name}</span>
          <span className="muted">Change</span>
        </>
      ) : (
        <>
          <span className="grow">
            <strong>Unknown</strong> <span className="muted">· someone needs to sign up</span>
          </span>
          <span aria-hidden="true">›</span>
        </>
      )}
    </button>
  );
}

function Column(props: {
  layout: string | undefined;
  title: ReactNode;
  friends: Friend[];
  active?: boolean;
  mine: string | undefined;
  onTap: (friend: Friend) => void;
  onHold: (friend: Friend) => void;
}) {
  const portraits =
    props.layout === 'Portraits' ||
    props.layout === 'Gallery' ||
    (props.layout === 'Table' && props.active);
  return (
    <section
      className={`friend-column${props.active ? ' on' : ''}${portraits ? ' portrait-grid' : ''}`}
    >
      <h2 className="section-title" style={{ margin: '0 0 2px' }}>
        {props.title}
      </h2>
      {props.friends.map((f) => (
        <FriendName
          key={f.id}
          showMark={props.active === undefined}
          mine={props.mine === f.id}
          friend={f}
          onTap={props.onTap}
          onHold={props.onHold}
        />
      ))}
    </section>
  );
}

function FriendName({
  friend,
  showMark,
  mine,
  onTap,
  onHold,
}: {
  friend: Friend;
  showMark: boolean;
  mine: boolean;
  onTap: (friend: Friend) => void;
  onHold: (friend: Friend) => void;
}) {
  const press = useLongPress(
    () => onTap(friend),
    () => onHold(friend),
  );
  return (
    <button
      className="friend-name"
      data-me={mine || undefined}
      aria-pressed={showMark ? friend.active : undefined}
      {...press}
      aria-label={`${friend.name}${mine ? ', you' : ''}${showMark ? (friend.active ? ', coming' : ', not coming') : ''} (hold to edit)`}
    >
      {showMark && (
        <span className="rsvp-mark" aria-hidden="true">
          {friend.active && <Icon name="check" size={14} />}
        </span>
      )}
      <Avatar name={friend.name} {...(friend.photo && { photo: friend.photo })} size={28} />
      <span className="roll-name">
        {friend.name}
        {mine && <small> You</small>}
      </span>
    </button>
  );
}

/**
 * Changing someone: their photo, name, or taking them off the list. Just looking (no password),
 * only their photo: that's all the server takes without it.
 */
function EditFriend({
  friend,
  onClose,
  photoOnly = false,
}: {
  friend: Friend;
  onClose: () => void;
  photoOnly?: boolean;
}) {
  const rename = useFriends((s) => s.rename);
  const remove = useFriends((s) => s.remove);
  const setPhoto = useFriends((s) => s.setPhoto);
  const photo = useFriends((s) => s.friends?.find((f) => f.id === friend.id)?.photo);
  const allBags = usePreparedBags((s) => s.bags);
  const loadBags = usePreparedBags((s) => s.load);
  const removeBags = usePreparedBags((s) => s.removeAllBy);
  const bagCount = bagsOf(allBags, friend.id).length;
  useEffect(() => {
    if (!photoOnly && allBags === null) void loadBags();
  }, [allBags, loadBags, photoOnly]);
  const [name, setName] = useState(friend.name);
  const [confirming, setConfirming] = useState(false);
  /** A photo just taken, picked or pasted, being framed. */
  const [framing, setFraming] = useState<File | null>(null);

  if (framing) {
    return (
      <div
        className="overlay"
        role="dialog"
        aria-modal="true"
        aria-label={`Photo of ${friend.name}`}
      >
        <div className="overlay-header">
          <div className="grow" style={{ fontWeight: 600 }}>
            Photo of {friend.name}
          </div>
        </div>
        <div className="overlay-body">
          <PhotoFramer
            file={framing}
            onCancel={() => setFraming(null)}
            onSave={(dataUrl) => {
              setPhoto(friend.id, dataUrl);
              setFraming(null);
            }}
          />
        </div>
      </div>
    );
  }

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
        <button onClick={onClose}>{photoOnly ? 'Done' : 'Cancel'}</button>
      </div>
      <form className="overlay-body" onSubmit={save}>
        <div className="row" style={{ gap: 12 }}>
          <Avatar name={friend.name} {...(photo && { photo })} size={72} />
          <div className="grow" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <PhotoSources onPicked={setFraming} />
            {photo && !photoOnly && (
              <button
                type="button"
                className="danger-text"
                onClick={() => setPhoto(friend.id, null)}
              >
                Remove photo
              </button>
            )}
          </div>
        </div>
        {!photoOnly && (
          <>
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
                <span>
                  Remove {friend.name} from your list? Past games keep their name.
                  {bagCount > 0 &&
                    ` The ${bagCount === 1 ? 'bag' : `${bagCount} bags`} they prepared will be deleted too.`}
                </span>
                <div className="row">
                  <button type="button" className="grow" onClick={() => setConfirming(false)}>
                    Keep
                  </button>
                  <button
                    type="button"
                    className="grow danger-text"
                    onClick={() => {
                      remove(friend.id);
                      removeBags(friend.id);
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
          </>
        )}
      </form>
    </div>
  );
}
