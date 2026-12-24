import { useState } from 'react';
import { useNavigation } from '../../app/navigation';
import { getCharacter } from '../../data/characters';
import { bagHints } from '../../data/guide/bagHints';
import { CHARACTER_GUIDE } from '../../data/guide/characters';
import { CharacterToken } from '../components/CharacterToken';

/**
 * Help while making a bag: anything worth a second look once it's full, what each character in it
 * means for the game (folded away), and the guide's part on this script, with example bags. The
 * guide opens over the bag, which stays as it is underneath.
 */
export function BagTips({
  scriptId,
  characterIds,
  playerCount,
}: {
  scriptId: string;
  /** The bag's characters, Travellers left out. */
  characterIds: readonly string[];
  /** How many characters it needs, Travellers left out. */
  playerCount: number;
}) {
  const navigate = useNavigation((s) => s.navigate);
  const [open, setOpen] = useState(false);
  const hints = bagHints(scriptId, characterIds, playerCount);
  const tipped = characterIds.filter((id) => CHARACTER_GUIDE[id]);
  return (
    <section className="bag-tips">
      {hints.map((hint) => (
        <p key={hint} className="notice info" style={{ margin: 0 }}>
          {hint}
        </p>
      ))}
      {tipped.length > 0 && (
        <div className="card fold">
          <button className="fold-head" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
            <span className="grow">
              <strong>Tips for what’s in the bag ({tipped.length})</strong>
              <span className="action-hint">What each character means for the game</span>
            </span>
            <span className="muted" aria-hidden="true">
              {open ? '▲' : '▼'}
            </span>
          </button>
          {open && (
            <ul className="guide-characters fold-body">
              {tipped.map((id) => {
                const character = getCharacter(id);
                return (
                  <li key={id} className="guide-tip-row">
                    <CharacterToken character={character} size={36} />
                    <span>
                      <strong>{character.name}</strong> {CHARACTER_GUIDE[id]!.tip}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
      <button
        className="link-button"
        style={{ alignSelf: 'flex-start' }}
        onClick={() =>
          navigate(
            scriptId.startsWith('custom-')
              ? { name: 'guide', scriptId }
              : { name: 'guide', open: scriptId },
          )
        }
      >
        {scriptId.startsWith('custom-')
          ? 'Characters and storytelling guide'
          : 'How to make a good bag, with example bags'}
      </button>
    </section>
  );
}
