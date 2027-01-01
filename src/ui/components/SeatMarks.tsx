import type { GameState, PlayerState } from '../../engine/model/state';
import { playerLabel } from '../../engine/selectors/players';
import { getCharacter } from '../../data/characters';
import { remindersFor } from './grimoireSeat';

/** Include derived marks like the Evil Twin's partner as well as placed tokens. */
export function SeatMarks({ state, player }: { state: GameState; player: PlayerState }) {
  const marks = remindersFor(player, state, true);
  if (!marks.length) return null;
  return (
    <div className="private-marks">
      {marks.map((mark) => {
        const source = state.reminders.find((r) => r.id === mark.key)?.sourcePlayerId;
        const label =
          mark.characterId === 'gnome' && mark.label === 'Amigo' && source && state.players[source]
            ? 'Amigo of ' + playerLabel(state, source)
            : mark.label;
        return (
          <div key={mark.key}>
            <strong>{label}</strong>
            <span>{getCharacter(mark.characterId).name}</span>
          </div>
        );
      })}
    </div>
  );
}
