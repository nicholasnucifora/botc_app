import { useRedesign } from '../redesign';
import { BagPennant } from './BagPresentation';
import { shuffle } from '../../engine/setup/randomDeal';
import { getCharacter } from '../../data/characters';
import type { Script } from '../../data/scripts';
import { bluffChoices } from '../../engine/setup/preparedBags';
import { popeBluff } from '../../engine/setup/pope';
import { CharacterGrid } from './CharacterGrid';

export function BluffPicker({
  script,
  ids,
  extras,
  bluffs,
  drunkBelieves,
  onChange,
}: {
  script: Script;
  ids: readonly string[];
  extras: readonly string[];
  /** Chosen so far. */
  bluffs: readonly string[];
  /** The Townsfolk the Drunk thinks they are, marked so it isn't picked by accident. */
  drunkBelieves?: string | null;
  onChange: (bluffs: string[]) => void;
}) {
  const modern = useRedesign();
  const pope = extras.includes('pope');
  const choices = bluffChoices(script, ids, extras);
  const shown = pope ? bluffChoices(script, []) : choices;
  const chosen = bluffs.filter((id) => choices.includes(id));
  const full = chosen.length >= 3;
  return (
    <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div>
        {modern ? (
          <BagPennant
            id={ids.find((id) => getCharacter(id).team === 'demon')}
            random={choices.length >= 3 ? () => onChange(shuffle(choices).slice(0, 3)) : undefined}
          >
            Demon bluffs ({chosen.length}/3)
          </BagPennant>
        ) : (
          <strong>Demon bluffs ({chosen.length}/3)</strong>
        )}
        <div className="muted" style={{ fontSize: '0.85rem' }}>
          {pope
            ? 'Choose three different good characters. Duplicates can be bluffs, even in play.'
            : "3 good characters that aren't in the bag, for the Demon on night 1."}
          {full && ' Tap a chosen one to swap it.'}
        </div>
      </div>
      <CharacterGrid
        bagView={modern ? 'choice' : undefined}
        choices={shown.map((id) => {
          const selected = chosen.includes(id);
          const eligible = choices.includes(id);
          const note = [
            popeBluff(ids, id, extras) ? 'Duplicate' : !eligible ? 'In play' : '',
            id === drunkBelieves ? 'Drunk thinks' : '',
          ]
            .filter(Boolean)
            .join(' · ');
          return {
            character: getCharacter(id),
            selected,
            disabled: !eligible || (!selected && full),
            ...(note && { note }),
          };
        })}
        onPick={(c) =>
          onChange(chosen.includes(c.id) ? chosen.filter((id) => id !== c.id) : [...chosen, c.id])
        }
      />
    </section>
  );
}
