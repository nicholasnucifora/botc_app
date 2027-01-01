import { useRedesign } from '../../redesign';
import { useContext, type ReactNode } from 'react';
import { usePlayerPhotos } from '../../../app/friends';
import { Avatar } from '../../components/Avatar';
import { HoldButton } from '../../components/HoldButton';
import { PhoneHolders } from './phoneHolders';

function Holders() {
  const players = useContext(PhoneHolders);
  const photos = usePlayerPhotos(players);
  if (players.length === 0) return null;
  return (
    <div className="phone-holders">
      {players.map((p) => (
        <span key={p.id} className="phone-holder">
          {photos[p.id] && <Avatar name={p.name} photo={photos[p.id]} size={28} />}
          {p.name}
        </span>
      ))}
    </div>
  );
}

interface Props {
  /** Small line at the top, e.g. "You are the Fortune Teller". */
  title?: string;
  /** A shared reveal names its recipients in the body instead of the top bar. */
  jointTitle?: string;
  message?: string;
  children?: ReactNode;
  /** The player's own action (e.g. Confirm). Omit for info the Storyteller takes back. */
  footer?: ReactNode;
  /** Show the Storyteller's press-and-hold to take the phone back. */
  onStorytellerUnlock?: () => void;
  /** What the hold button says (default: "Storyteller: hold to continue"). */
  holdLabel?: string;
}

/**
 * Full-screen view while the phone is with a player. No Storyteller controls or secret info
 * are reachable from here; the only way back is the Storyteller's press-and-hold.
 */
export function PlayerMode({
  title,
  jointTitle,
  message,
  children,
  footer,
  onStorytellerUnlock,
  holdLabel = 'Storyteller: hold to continue',
}: Props) {
  const modern = useRedesign();
  const heading = (
    <>
      {!jointTitle && <Holders />}
      {title && <div className="player-title">{title}</div>}
      {message && <div className="player-message">{message}</div>}
    </>
  );
  return (
    <div
      className={modern ? 'player-mode design-player' : 'player-mode'}
      role="dialog"
      aria-modal="true"
      aria-label={jointTitle ?? message ?? title}
      onContextMenu={(e) => e.preventDefault()}
    >
      {modern ? <div className="player-heading">{heading}</div> : heading}
      {/* Only this part scrolls, so the buttons are always on screen. */}
      <div className="player-body">
        {jointTitle && <div className="joint-title">{jointTitle}</div>}
        {children}
      </div>
      {footer && <div className="player-footer">{footer}</div>}
      {onStorytellerUnlock && <HoldButton label={holdLabel} onComplete={onStorytellerUnlock} />}
    </div>
  );
}
