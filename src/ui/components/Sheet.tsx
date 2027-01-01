import { useRedesign } from '../redesign';
import type { ReactNode } from 'react';

/**
 * A pop-up that slides up from the bottom, leaving the screen above it in view. Tapping outside
 * closes it. `tall` takes up nearly the whole screen, for when what's underneath doesn't matter.
 */
export function Sheet({
  label,
  title,
  closeLabel = 'Cancel',
  onClose,
  tall = false,
  children,
}: {
  label: string;
  title?: string | undefined;
  closeLabel?: string;
  onClose: () => void;
  tall?: boolean;
  children: ReactNode;
}) {
  const modern = useRedesign() && !!title;
  return (
    <>
      <div
        className={modern ? 'sheet-backdrop popup-shade' : 'sheet-backdrop'}
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={modern ? 'sheet game-popup' : `sheet${tall ? ' tall' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={modern ? title : label}
      >
        {modern ? (
          <>
            <div className="popup-top">
              <h2>{title}</h2>
              <button onClick={onClose}>{closeLabel}</button>
            </div>
            <div className="popup-body">{children}</div>
          </>
        ) : (
          <>
            <div className="sheet-handle" />
            {children}
          </>
        )}
      </div>
    </>
  );
}
