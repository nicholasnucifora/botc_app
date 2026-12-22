import type { GameState } from '../../../engine/model/state';
import { travellerEndgame } from '../../../engine/resolution/wins';

/** Private. The true living total can include a Zombuul that the table sees as dead. */
export function TravellerCount({ state }: { state: GameState }) {
  const count = travellerEndgame(state);
  if (!count) return null;
  const { alive, travellers, nonTravellers, finalThree } = count;
  return (
    <section className={finalThree ? 'notice warning' : 'notice info'} aria-label="Traveller count">
      <div>
        <strong>
          {finalThree && 'Final three · '}
          {nonTravellers} {nonTravellers === 1 ? 'non-Traveller' : 'non-Travellers'}
        </strong>
      </div>
      <div>
        {travellers
          ? `${alive} alive in total, including ${travellers} ${travellers === 1 ? 'Traveller' : 'Travellers'}.`
          : 'No Travellers are alive.'}
      </div>
      <div>Evil normally wins at 2 non-Travellers, including the Demon.</div>
    </section>
  );
}
