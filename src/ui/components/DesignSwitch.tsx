import { useNavigation } from '../../app/navigation';
import { useRedesign, toggleRedesign } from '../redesign';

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
      title={on ? 'Switch to classic design' : 'Try the new design'}
      onClick={toggleRedesign}
    >
      <span aria-hidden="true" />
      <small aria-hidden="true">New design</small>
    </button>
  );
}
