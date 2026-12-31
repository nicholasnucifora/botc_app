import { useRedesign } from '../redesign';
import { BagPennant } from './BagPresentation';
import { getCharacter } from '../../data/characters';
import { pickRedHerring } from '../../engine/setup/preparedBags';
import { CharacterGrid } from './CharacterGrid';
import { CharacterToken } from './CharacterToken';

/**
 * Choosing the Fortune Teller's red herring as a character in the bag, before anyone has theirs:
 * whoever gets it is the red herring, for the whole game. Tap the chosen one again to clear it.
 */
export function RedHerringPicker({
  choices,
  chosen,
  hint,
  onChange,
}: {
  /** The good characters in the bag (`redHerringChoices`). */
  choices: readonly string[];
  chosen: string | null;
  /** What it is, under the heading. */
  hint: string;
  onChange: (characterId: string | null, random: boolean) => void;
}) {
  const modern = useRedesign();
  const random = () => onChange(pickRedHerring(choices), true);
  return (
    <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {modern ? (
        <>
          <BagPennant id="fortuneteller" random={choices.length ? random : undefined}>
            Red herring
          </BagPennant>
          <div className="muted">{hint}</div>
        </>
      ) : (
        <div className="row">
          <CharacterToken character={getCharacter('fortuneteller')} size={40} />
          <div className="grow">
            <strong>Fortune Teller red herring</strong>
            <div className="muted" style={{ fontSize: '0.85rem' }}>
              {hint}
            </div>
          </div>
        </div>
      )}
      <CharacterGrid
        bagView={modern ? 'choice' : undefined}
        choices={choices.map((id) => ({ character: getCharacter(id), selected: chosen === id }))}
        onPick={(c) => onChange(chosen === c.id ? null : c.id, false)}
        firstAction={
          !modern && (
            <button type="button" className="chip" disabled={!choices.length} onClick={random}>
              Random
            </button>
          )
        }
      />
    </section>
  );
}
