import { spiritOfIvory } from '../../../engine/characters/storyteller/spiritOfIvory';
import { useGame } from '../../useGame';

/** Only on the Storyteller's private day and night views. */
export function SpiritOfIvory() {
  const { state } = useGame();
  const tally = spiritOfIvory(state);
  if (!tally) return null;
  return (
    <aside className={tally.full ? 'notice warning' : 'notice info'}>
      <strong>
        Spirit of Ivory · {tally.evil} evil, limit {tally.limit}
      </strong>
      <div>
        {tally.full ? 'Nobody else can turn evil.' : 'The evil team can still grow.'} Dead players
        count.{tally.hasTravellers && ' Travellers are separate.'}
      </div>
    </aside>
  );
}
