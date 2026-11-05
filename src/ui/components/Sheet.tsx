import type { ReactNode } from 'react';

/**
 * A pop-up that slides up from the bottom, leaving the screen above it in view. Tapping outside
 * closes it. `tall` takes up nearly the whole screen, for when what's underneath doesn't matter.
 */
export function Sheet({
  label,
  onClose,
  tall = false,
  children,
}: {
  label: string;
  onClose: () => void;
  tall?: boolean;
  children: ReactNode;
}) {
  return (
    <>
      <div className="sheet-backdrop" onClick={onClose} aria-hidden="true" />
      <div
        className={`sheet${tall ? ' tall' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={label}
      >
        <div className="sheet-handle" />
        {children}
      </div>
    </>
  );
}
