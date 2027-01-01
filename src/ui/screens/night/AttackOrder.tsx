import type { GameState } from '../../../engine/model/state';
import { playerLabel } from '../../../engine/selectors/players';

/** Only names and tap positions. The same strip is safe before and after handback. */
export function AttackOrder({
  state,
  choices,
  count = choices.length,
}: {
  state: GameState;
  choices: readonly string[];
  count?: number;
}) {
  return (
    <div className="attack-order" role="status">
      {Array.from({ length: count }, (_, i) => {
        const id = choices[i];
        return (
          <span key={i} className={id ? 'chosen' : undefined}>
            <b className="order-number">{i + 1}</b>
            <span>{id ? playerLabel(state, id) : i === choices.length ? 'Pick now' : '—'}</span>
          </span>
        );
      })}
    </div>
  );
}
