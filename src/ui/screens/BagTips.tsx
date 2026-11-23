import { useState } from 'react';
import { getCharacter } from '../../data/characters';
import { CHARACTER_TIPS } from '../../data/guide/advice';
import { bagHints } from '../../data/guide/bagHints';
import { CharacterToken } from '../components/CharacterToken';
import { GuideOverlay } from './GuideScreen';
import { TermText } from '../components/Terms';

/**
 * Help while making a bag: anything worth a second look once it's full, what each character in it
 * means for the game (folded away), and the guide's part on this script, opened over the bag so
 * nothing is lost.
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
  const [open, setOpen] = useState(false);
  const [guide, setGuide] = useState(false);
  const hints = bagHints(scriptId, characterIds, playerCount);
  const tipped = characterIds.filter((id) => CHARACTER_TIPS[id]);
  return (
    <section className="bag-tips">
      {hints.map((hint) => (
        <p key={hint} className="notice info" style={{ margin: 0 }}>
          <TermText text={hint} scope="app" />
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
                  <li key={id}>
                    <CharacterToken character={character} size={36} />
                    <span>
                      <strong>{character.name}</strong>{' '}
                      <TermText text={CHARACTER_TIPS[id]!} scope="app" />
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
        onClick={() => setGuide(true)}
      >
        How to make a good bag
      </button>
      {guide && <GuideOverlay open={scriptId} onClose={() => setGuide(false)} />}
    </section>
  );
}
