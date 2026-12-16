import { useState } from 'react';
import { usePlayerPhotos } from '../../../app/friends';
import type { Friend } from '../../../app/persistence/db';
import type { PersonRef } from '../../../engine/model/state';
import { Avatar } from '../../components/Avatar';
import { HoldButton } from '../../components/HoldButton';
import { Sheet } from '../../components/Sheet';
import { StorytellerRoster } from '../../components/StorytellerChoices';
import type { Recap } from './useRecap';

export function ReviewStoryteller({
  person,
  onSave,
}: {
  person: PersonRef | null;
  onSave: Recap['recordStoryteller'];
}) {
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState<Friend | string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const { host: photo } = usePlayerPhotos(
    person ? [{ id: 'host', rosterId: person.rosterId }] : [],
  );
  if (person)
    return (
      <div className="row">
        <span className="muted">Storyteller</span>
        <Avatar name={person.name} {...(photo && { photo })} size={26} />
        <strong className="rank-name">{person.name}</strong>
      </div>
    );
  if (!onSave) return null;
  const close = () => {
    if (saving) return;
    setOpen(false);
    setChoice(null);
    setError('');
  };
  const confirm = async () => {
    if (!choice || saving) return;
    setSaving(true);
    try {
      await onSave(choice);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save. Please try again.');
      setSaving(false);
    }
  };
  const name = typeof choice === 'string' ? choice : choice?.name;
  return (
    <>
      <button className="list-button" onClick={() => setOpen(true)}>
        <span>Add Storyteller</span>
        <span aria-hidden="true">›</span>
      </button>
      {open && (
        <Sheet label="Who ran this game?" onClose={close}>
          <h2>Who ran this game?</h2>
          {choice && name ? (
            <>
              <div className="row">
                <Avatar
                  name={name}
                  {...(typeof choice !== 'string' && choice.photo && { photo: choice.photo })}
                  size={40}
                />
                <strong style={{ overflowWrap: 'anywhere' }}>{name}</strong>
              </div>
              <p className="notice warning">
                You can’t change this game’s Storyteller after saving.
              </p>
              {typeof choice === 'string' && (
                <span className="muted">This also adds them to this location’s players list.</span>
              )}
              {error && (
                <p role="alert" className="issue error">
                  {error}
                </p>
              )}
              {saving ? (
                <p role="status">Saving…</p>
              ) : (
                <>
                  <HoldButton
                    label="Hold to confirm Storyteller"
                    className="go"
                    duration={2000}
                    onComplete={() => void confirm()}
                  />
                  <button
                    onClick={() => {
                      setChoice(null);
                      setError('');
                    }}
                  >
                    Choose someone else
                  </button>
                </>
              )}
            </>
          ) : (
            <StorytellerRoster onPick={setChoice} submitLabel="Next" />
          )}
          {!saving && (
            <button className="quiet-link" onClick={close}>
              Cancel
            </button>
          )}
        </Sheet>
      )}
    </>
  );
}
