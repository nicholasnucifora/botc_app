import type { ReactNode } from 'react';
import { HoldButton } from '../../components/HoldButton';

interface Props {
  /** Small line at the top, e.g. "You are the Fortune Teller". */
  title?: string;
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
  message,
  children,
  footer,
  onStorytellerUnlock,
  holdLabel = 'Storyteller: hold to continue',
}: Props) {
  return (
    <div
      className="player-mode"
      role="dialog"
      aria-modal="true"
      aria-label={message ?? title}
      onContextMenu={(e) => e.preventDefault()}
    >
      {title && <div className="player-title">{title}</div>}
      {message && <div className="player-message">{message}</div>}
      {/* Only this part scrolls, so the buttons are always on screen. */}
      <div className="player-body">{children}</div>
      {footer && <div className="player-footer">{footer}</div>}
      {onStorytellerUnlock && <HoldButton label={holdLabel} onComplete={onStorytellerUnlock} />}
    </div>
  );
}

/**
 * Shown after the player confirms: they hand the phone back, and only the Storyteller can
 * unlock. Shows what they chose (their own choice, so nothing secret) so the Storyteller can
 * think about the answer before seeing the app's suggestion.
 */
export function HandBack({ onUnlock, chose }: { onUnlock: () => void; chose?: string }) {
  return (
    <PlayerMode onStorytellerUnlock={onUnlock}>
      <div className="player-message">Thank you.</div>
      <div className="player-message" style={{ color: 'var(--text-muted)' }}>
        Hand the phone back to the Storyteller.
      </div>
      {chose && <div className="player-name-big">{chose}</div>}
    </PlayerMode>
  );
}
