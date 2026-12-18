import { useState, type ReactNode } from 'react';
import type { CharacterDef, Team } from '../../data/schema';
import { CharacterRow } from './CharacterRow';
import { CharacterToken } from './CharacterToken';

export interface CharacterChoice {
  character: CharacterDef;
  /** e.g. "Lee has this". Shown small under the name. */
  note?: string;
  /** Already given to someone else (still pickable: it asks to move it). */
  taken?: boolean;
  selected?: boolean;
  /** Not allowed here: greyed out and can't be picked. */
  disabled?: boolean;
}

const HEADINGS: Partial<Record<Team, string>> = {
  townsfolk: 'Townsfolk',
  outsider: 'Outsiders',
  minion: 'Minions',
  demon: 'Demon',
  traveller: 'Travellers',
  fabled: 'Fabled',
  loric: 'Loric',
};

/**
 * Characters as a compact grid of tokens with names, grouped by type, so the whole script fits
 * on a phone screen. "Show abilities" switches to a list with each ability's text.
 *
 * `tight` is for a choice made by a player or in front of the table: everyone has a character
 * sheet, so it's just the tokens, small enough to see them all at once.
 *
 * `children` go before the characters: a choice that isn't one (the Librarian's "0").
 */
export function CharacterGrid({
  choices,
  onPick,
  tight = false,
  compact = false,
  firstAction,
  children,
}: {
  choices: readonly CharacterChoice[];
  onPick: (character: CharacterDef) => void;
  tight?: boolean;
  /** Small tokens like a player choice, but with the Storyteller's ability toggle. */
  compact?: boolean;
  /** Optional action before manual choices, beside Show abilities. */
  firstAction?: ReactNode;
  children?: ReactNode;
}) {
  const [showAbilities, setShowAbilities] = useState(false);
  const teams = [...new Set(choices.map((c) => c.character.team))];
  // A whole script needs a little more squeezing to fit.
  const tokenSize = !tight && !compact ? 52 : choices.length > 20 ? 38 : 44;
  const toggle = !tight && (
    <button
      className="chip"
      style={{ alignSelf: 'flex-end' }}
      aria-pressed={showAbilities}
      onClick={() => setShowAbilities((v) => !v)}
    >
      {showAbilities ? 'Hide abilities' : 'Show abilities'}
    </button>
  );

  return (
    <div className={`character-picker${tight || compact ? ' tight' : ''}`}>
      {firstAction ? (
        <div className="row" style={{ justifyContent: 'space-between' }}>
          {firstAction}
          {toggle}
        </div>
      ) : (
        toggle
      )}
      {children}
      {teams.map((team) => (
        <section key={team}>
          <h3 className="section-title">{HEADINGS[team] ?? team}</h3>
          {showAbilities ? (
            <div className="list">
              {choices
                .filter((c) => c.character.team === team)
                .map((c) => (
                  <CharacterRow
                    key={c.character.id}
                    character={c.character}
                    selected={c.selected}
                    disabled={c.disabled}
                    {...(c.note && { note: c.note })}
                    onClick={() => onPick(c.character)}
                  />
                ))}
            </div>
          ) : (
            <div className="character-grid">
              {choices
                .filter((c) => c.character.team === team)
                .map((c) => (
                  <button
                    key={c.character.id}
                    className={`character-tile${c.selected ? ' selected' : ''}${c.taken ? ' taken' : ''}`}
                    aria-pressed={c.selected}
                    disabled={c.disabled}
                    onClick={() => onPick(c.character)}
                  >
                    <CharacterToken character={c.character} size={tokenSize} />
                    <span>{c.character.name}</span>
                    {c.note && <span className="tile-note">{c.note}</span>}
                  </button>
                ))}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
