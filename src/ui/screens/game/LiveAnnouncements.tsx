import type { liveChanges } from '../../../engine/setup/announcements';
import { CharacterToken } from '../../components/CharacterToken';
import { useGame } from '../../useGame';

/** Keep the grimoire covered while reading to the table. Apply all changes as one Undo. */
export function LiveAnnouncements({
  changes,
  onBack,
  onDone,
}: {
  changes: ReturnType<typeof liveChanges>;
  onBack: () => void;
  onDone: (showDayNotes: boolean) => void;
}) {
  const { dispatch } = useGame();
  return (
    <div
      className="overlay extra-picker"
      role="dialog"
      aria-modal="true"
      aria-label="Announce changes"
    >
      <div className="extra-header">
        <div className="row">
          <strong className="grow">Read aloud to everyone</strong>
          <button className="chip" onClick={onBack}>
            Back
          </button>
        </div>
      </div>
      <div className="overlay-body extra-characters">
        {changes.map(({ character, words, prompt, event }) => (
          <section className="card opening-announcement" key={character.id}>
            <div className="row">
              <CharacterToken character={character} size={38} tight />
              <strong>
                {character.name}
                {event.type === 'StorytellerCharacterRemoved' && ' · Ending'}
              </strong>
            </div>
            <div>{words}</div>
            {prompt && (
              <div className="extra-ability muted">
                <strong>For you</strong> · {prompt}
              </div>
            )}
          </section>
        ))}
        <button
          className="primary"
          onClick={() => {
            dispatch(...changes.map((c) => c.event));
            onDone(changes.some((c) => c.showDayNotes));
          }}
        >
          Announced · Continue
        </button>
      </div>
    </div>
  );
}
