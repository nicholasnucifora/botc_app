import { useNavigation } from '../../app/navigation';
import { useRedesign, toggleRedesign } from '../redesign';

export const designPages =
  'Locations, Home, Players, Stats, Bag, Game setup, Handout, Day, Night and Info';

/** Only mount in the app toolbar, never in a reveal or a player's choice. */
export function DesignSwitch() {
  const on = useRedesign();
  const locked = useNavigation((s) => s.locked);
  if (locked) return null;
  return (
    <button
      type="button"
      className="design-switch"
      role="switch"
      aria-label="New design"
      aria-checked={on}
      title={(on ? 'Use the old design for ' : 'Try the new design for ') + designPages}
      onClick={toggleRedesign}
    >
      <span aria-hidden="true" />
      <small aria-hidden="true">
        <b>Old</b>
        <b>New</b>
      </small>
    </button>
  );
}
