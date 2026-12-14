import { useState, type FormEvent } from 'react';
import { useFriends } from '../../app/friends';
import { sameName } from '../../app/persistence/db';
import { chooseStoryteller, useMeChoice, useStoryteller } from '../../app/storyteller';
import { Avatar } from './Avatar';
import { Sheet } from './Sheet';

/**
 * Everyone on the players list, and a way to add someone new. Tapping someone signs them up to
 * storytell the next game (everyone sees it), or with `me`, says that's who's making bags on this
 * phone (and changes nothing for anyone else).
 */
export function StorytellerChoices({
  onChosen,
  me = false,
  allowUnknown = false,
}: {
  onChosen: (id: string | null) => void;
  /** Who's making bags on this phone, not who's storytelling: it never changes that. */
  me?: boolean;
  /** Offer "Unknown": nobody has signed up to storytell yet. */
  allowUnknown?: boolean;
}) {
  const friends = useFriends((s) => s.friends) ?? [];
  const add = useFriends((s) => s.add);
  const storyteller = useStoryteller();
  const lastTime = useMeChoice((s) => s.id);
  const chooseMe = useMeChoice((s) => s.choose);
  // Saying who you are starts with nobody chosen: whoever it was last time is only pointed out.
  const current = me ? undefined : (storyteller?.id ?? null);
  const [name, setName] = useState('');

  const pick = (id: string | null) => {
    if (!me) chooseStoryteller(id);
    else if (id) chooseMe(id);
    onChosen(id);
  };
  const addNew = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    // Two people of the same name would have separate bags, so typing a name picks them instead.
    pick((friends.find((f) => sameName(f.name, trimmed)) ?? add(trimmed, false)).id);
  };

  return (
    <>
      {allowUnknown && (
        <button
          className={`friend-name${current === null ? ' selected' : ''}`}
          aria-pressed={current === null}
          onClick={() => pick(null)}
        >
          Unknown: someone needs to sign up
        </button>
      )}
      {friends.length > 0 && (
        <div className="storyteller-choices">
          {friends.map((f) => (
            <button
              key={f.id}
              className={`friend-name${f.id === current ? ' selected' : ''}`}
              aria-pressed={f.id === current}
              onClick={() => pick(f.id)}
            >
              <Avatar name={f.name} {...(f.photo && { photo: f.photo })} size={28} />
              <span className="grow friend-name-text">{f.name}</span>
              {me && f.id === lastTime && <span className="last-time">last time</span>}
            </button>
          ))}
        </div>
      )}
      <form className="row" onSubmit={addNew}>
        <input
          className="text-input grow"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Someone new"
          autoCapitalize="words"
          autoComplete="off"
          enterKeyHint="done"
          aria-label="New Storyteller's name"
        />
        <button type="submit">Add</button>
      </form>
    </>
  );
}

/** Choosing who's storytelling, in a pop-up. */
export function StorytellerSheet({
  onChosen,
  onClose,
  allowUnknown = false,
}: {
  onChosen: (id: string | null) => void;
  onClose: () => void;
  allowUnknown?: boolean;
}) {
  return (
    <Sheet label="Who's storytelling?" onClose={onClose}>
      <h2>Who's storytelling?</h2>
      <StorytellerChoices onChosen={onChosen} allowUnknown={allowUnknown} />
    </Sheet>
  );
}
