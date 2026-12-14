import { getCharacter } from '../../data/characters';
import type { RecapEntry, RecapIcon } from '../../engine/history/recap';
import { CharacterToken } from './CharacterToken';
import { NoteParts } from './NoteParts';
import { Shroud } from './SeatCircle';

/**
 * One thing that happened in a finished game: the token it's about, then what happened in words
 * with everyone's characters drawn in, and underneath why it might not mean what it says (they
 * were poisoned). Made to be skimmed: what matters is bold and in colour.
 */
export function RecapBeat({ entry, large = false }: { entry: RecapEntry; large?: boolean }) {
  const { title, icon, kind, lines, note, state } = entry;
  const size = large ? 56 : 44;
  return (
    <div className={`recap-beat${large ? ' large' : ''}`}>
      {icon ? (
        <BeatToken icon={icon} size={size} />
      ) : kind === undefined ? (
        // Nominations aren't about anyone in particular: a raised hand.
        <span className="recap-token" style={{ width: size, height: size }} aria-hidden="true">
          <svg className="recap-hand" viewBox="0 0 24 24">
            <path d="M8 12V5.5a1.5 1.5 0 0 1 3 0V11m0-6.5a1.5 1.5 0 0 1 3 0V11m0-5a1.5 1.5 0 0 1 3 0v8.5a6 6 0 0 1-6 6h-.6a6 6 0 0 1-4.7-2.3L3.6 15a1.6 1.6 0 0 1 2.4-2.1L8 15" />
          </svg>
        </span>
      ) : null}
      <div className="recap-words">
        <span className="recap-title">{title}</span>
        {lines.map((line, i) => (
          <span key={i}>
            <NoteParts parts={line} state={state} />
          </span>
        ))}
        {note && (
          <span className="recap-flaw">
            <NoteParts parts={note} state={state} />
          </span>
        )}
      </div>
    </div>
  );
}

/** Whose it was. The words say all of this too, so it isn't read out twice. */
function BeatToken({ icon, size }: { icon: RecapIcon; size: number }) {
  return (
    <span className="recap-token" style={{ width: size, height: size }} aria-hidden="true">
      <CharacterToken
        character={getCharacter(icon.characterId)}
        {...(icon.alignment && { alignment: icon.alignment })}
        size={size}
        tight
      />
      {icon.dead && <Shroud />}
    </span>
  );
}
