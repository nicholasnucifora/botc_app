import { useState, type FormEvent } from 'react';
import { useFriends } from '../../app/friends';
import { sameName } from '../../app/persistence/db';
import { useStorytellerChoice } from '../../app/storyteller';
import { Avatar } from './Avatar';
import { Sheet } from './Sheet';

/**
 * Everyone on the players list, and a way to add someone new. Tapping someone makes them the
 * Storyteller on this device.
 */
export function StorytellerChoices({ onChosen }: { onChosen: (id: string) => void }) {
  const friends = useFriends((s) => s.friends) ?? [];
  const add = useFriends((s) => s.add);
  const current = useStorytellerChoice((s) => s.id);
  const choose = useStorytellerChoice((s) => s.choose);
  const [name, setName] = useState('');

  const pick = (id: string) => {
    choose(id);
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
              {f.name}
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
}: {
  onChosen: (id: string) => void;
  onClose: () => void;
}) {
  return (
    <Sheet label="Who's storytelling?" onClose={onClose}>
      <h2>Who's storytelling?</h2>
      <StorytellerChoices onChosen={onChosen} />
    </Sheet>
  );
}
