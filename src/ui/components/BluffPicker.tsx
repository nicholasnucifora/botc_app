import { getCharacter } from '../../data/characters';
import { CharacterGrid } from './CharacterGrid';

/**
 * Choosing the Demon's 3 bluffs: good characters on the script that aren't in play. Tap to add
 * one; once there are 3 the rest are greyed out, and tapping a chosen one takes it out to swap.
 */
export function BluffPicker({
  choices,
  bluffs,
  drunkBelieves,
  hint,
  onChange,
}: {
  /** What can be a bluff (`bluffChoices`). */
  choices: readonly string[];
  /** Chosen so far. */
  bluffs: readonly string[];
  /** The Townsfolk the Drunk thinks they are, marked so it isn't picked by accident. */
  drunkBelieves?: string | null;
  /** What they're for, under the heading. */
  hint: string;
  onChange: (bluffs: string[]) => void;
}) {
  const chosen = bluffs.filter((id) => choices.includes(id));
  const full = chosen.length >= 3;
  return (
    <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div>
        <strong>Demon bluffs ({chosen.length}/3)</strong>
        <div className="muted" style={{ fontSize: '0.85rem' }}>
          {hint}
          {full && ' Tap a chosen one to swap it.'}
        </div>
      </div>
      <CharacterGrid
        choices={choices.map((id) => {
          const selected = chosen.includes(id);
          return {
            character: getCharacter(id),
            selected,
            disabled: !selected && full,
            ...(id === drunkBelieves && { note: 'Drunk thinks' }),
          };
        })}
        onPick={(c) =>
          onChange(chosen.includes(c.id) ? chosen.filter((id) => id !== c.id) : [...chosen, c.id])
        }
      />
    </section>
  );
}
