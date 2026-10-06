import { getCharacter } from '../../../data/characters';
import { isTraveller, seatedPlayers } from '../../../engine/selectors/players';
import { CharacterToken } from '../../components/CharacterToken';
import { useSetup } from './useSetup';

/** Good or evil for each Traveller (the Storyteller's choice), without opening their seat. */
export function TravellerAlignments() {
  const { state, dispatch } = useSetup();
  const travellers = seatedPlayers(state).filter(isTraveller);
  if (travellers.length === 0) return null;
  return (
    <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <strong>Travellers: good or evil? (your choice)</strong>
      {travellers.map((p) => (
        <div key={p.id} className="row" style={{ gap: 10 }}>
          <CharacterToken character={getCharacter(p.characterId!)} size={36} />
          <span className="grow">
            {p.name}, {getCharacter(p.characterId!).name}
          </span>
          <div className="segmented" role="group" aria-label={`${p.name}'s alignment`}>
            {(['good', 'evil'] as const).map((alignment) => (
              <button
                key={alignment}
                aria-pressed={p.travellerAlignment === alignment}
                onClick={() =>
                  dispatch({ type: 'TravellerAlignmentSet', playerId: p.id, alignment })
                }
              >
                {alignment === 'good' ? 'Good' : 'Evil'}
              </button>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
