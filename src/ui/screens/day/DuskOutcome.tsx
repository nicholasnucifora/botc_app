import type { ReactNode } from 'react';
import type { GameResult } from '../../../engine/model/state';

export function DuskOutcome({
  win,
  day,
  confirm,
  children,
}: {
  children?: ReactNode;
  win: GameResult | null;
  day: number;
  confirm: () => void;
}) {
  return (
    <>
      <p>
        {win && (
          <strong className={'outcome ' + win.winner}>
            {win.winner === 'good' ? 'Good' : 'Evil'} wins ·{' '}
          </strong>
        )}
        {children ?? win?.reason ?? 'Finish nominations and put the town to sleep?'}
      </p>
      <button className="primary" onClick={confirm}>
        {win ? 'Confirm · ' + win.winner + ' wins' : 'Start night ' + (day + 1)}
      </button>
    </>
  );
}
