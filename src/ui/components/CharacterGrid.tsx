import { sheetTeams } from '../../engine/setup/sheets';
import { TokenChoice, TeamRule, TeamTarget, type BagTargets } from './SheetChoices';
import { useState, type ReactNode } from 'react';
import { canCopy } from '../../engine/setup/pope';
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
  copies,
  bagView,
  children,
}: {
  choices: readonly CharacterChoice[];
  onPick: (character: CharacterDef) => void;
  tight?: boolean;
  /** Small tokens like a player choice, but with the Storyteller's ability toggle. */
  compact?: boolean;
  /** Optional action before manual choices, beside Show abilities. */
  firstAction?: ReactNode;
  bagView?: BagTargets | 'choice' | undefined;
  copies?: {
    ids: readonly string[];
    extras: readonly string[];
    limit: number;
    change: (id: string, delta: 1 | -1) => void;
  };
  children?: ReactNode;
}) {
  const [showAbilities, setShowAbilities] = useState(false);
  const pope = copies?.extras.includes('pope');
  const cell = (choice: CharacterChoice, token: ReactNode) => {
    const { id, name } = choice.character;
    if (!copies || !choice.selected || !canCopy(id, copies.extras)) return token;
    const amount = copies.ids.filter((c) => c === id).length;
    return (
      <div className="pope-token" key={id}>
        {token}
        <div className="pope-quantity">
          <button aria-label={`Remove one ${name}`} onClick={() => copies.change(id, -1)}>
            −
          </button>
          <strong aria-live="polite">{amount}</strong>
          <button
            aria-label={`Add another ${name}`}
            disabled={amount >= copies.limit}
            onClick={() => copies.change(id, 1)}
          >
            +
          </button>
        </div>
      </div>
    );
  };
  if (bagView) {
    const tokens = (list: readonly CharacterChoice[]) => (
      <div className={showAbilities ? 'role-list' : 'tokens'}>
        {list.map((c) =>
          cell(
            c,
            <TokenChoice
              key={c.character.id}
              id={c.character.id}
              note={c.note}
              abilities={showAbilities}
              selected={!!c.selected}
              disabled={!!c.disabled}
              onClick={() => onPick(c.character)}
            />,
          ),
        )}
      </div>
    );
    return (
      <div className="script-sheet selectable" id={pope ? 'pope-characters' : undefined}>
        {bagView === 'choice'
          ? tokens(choices)
          : sheetTeams.map((team) => {
              const options = choices.filter((c) => c.character.team === team);
              return (
                <section data-team={team} key={team}>
                  <TeamRule
                    team={team}
                    target={<TeamTarget team={team} {...bagView} />}
                    count={options.length}
                    abilities={showAbilities}
                    change={setShowAbilities}
                  />
                  {options.length ? tokens(options) : <p className="muted">None on this script</p>}
                </section>
              );
            })}
      </div>
    );
  }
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
    <div
      id={pope ? 'pope-characters' : undefined}
      className={`character-picker${tight || compact ? ' tight' : ''}`}
    >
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
        <section key={team} data-team={team}>
          <h3 className="section-title">{HEADINGS[team] ?? team}</h3>
          {showAbilities ? (
            <div className="list">
              {choices
                .filter((c) => c.character.team === team)
                .map((c) =>
                  cell(
                    c,
                    <CharacterRow
                      key={c.character.id}
                      character={c.character}
                      selected={c.selected}
                      disabled={c.disabled}
                      {...(c.note && { note: c.note })}
                      onClick={() => onPick(c.character)}
                    />,
                  ),
                )}
            </div>
          ) : (
            <div className="character-grid">
              {choices
                .filter((c) => c.character.team === team)
                .map((c) =>
                  cell(
                    c,
                    <button
                      key={c.character.id}
                      className={`character-tile${c.selected ? ' selected' : ''}${c.taken ? ' taken' : ''}`}
                      aria-pressed={c.selected}
                      disabled={c.disabled}
                      onClick={() => onPick(c.character)}
                    >
                      <CharacterToken
                        character={c.character}
                        size={tight ? `var(--pick-size, ${tokenSize}px)` : tokenSize}
                      />
                      <span>{c.character.name}</span>
                      {c.note && <span className="tile-note">{c.note}</span>}
                    </button>,
                  ),
                )}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
