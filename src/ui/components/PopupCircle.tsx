import type { ReactNode } from 'react';
import { Drape } from './Drape';
import { Icon } from './LineIcon';
import { useSwapMotion } from './useSwapMotion';

type Person = { id: string; name: string; alive: boolean };
export type SeatMark = {
  id: string;
  label: string;
  kind: 'by' | 'target' | 'both' | 'variable';
  symbol?: string;
};
export type CircleOptions = {
  players: Person[];
  picked?: string[];
  marks?: SeatMark[];
  ordered?: boolean;
  animate?: boolean;
  allowed?: (id: string) => boolean;
  choose: (id: string) => void;
  children?: ReactNode;
  gaps?: (index: number) => void;
};
export function PopupCircle({
  players,
  picked = [],
  marks = [],
  ordered = false,
  animate = false,
  allowed = () => true,
  choose,
  children,
  host,
  portrait,
  gaps,
  rotation = 0,
}: CircleOptions & {
  host: string;
  portrait: (name: string, id?: string) => ReactNode;
  rotation?: number;
}) {
  const { ref, controls } = useSwapMotion(animate);
  const slots = players.length + 1;
  const place = (i: number, radius = 42) => {
    const angle = Math.PI + (2 * Math.PI * (i + rotation)) / slots;
    return { left: 50 + radius * Math.sin(angle) + '%', top: 50 - radius * Math.cos(angle) + '%' };
  };
  return (
    <>
      <div
        ref={ref}
        className="pick-circle"
        data-dense={players.length >= 12 || undefined}
        data-gaps={!!gaps || undefined}
      >
        {players.map(({ id, name, alive }, i) => {
          const selected = picked.includes(id);
          const mark = marks.find((m) => m.id === id);
          return (
            <button
              key={id}
              data-motion={id}
              aria-pressed={selected}
              aria-label={name}
              data-mark={mark?.kind}
              aria-description={
                selected && ordered ? 'Choice ' + (picked.indexOf(id) + 1) : mark?.label
              }
              style={place(i + 1)}
              onClick={() => choose(id)}
              disabled={!allowed(id) || !!gaps}
            >
              <span>
                {portrait(name, id)}
                {!alive && <Drape />}
                {selected ? (
                  <i>{ordered ? picked.indexOf(id) + 1 : <Icon name="check" size={12} />}</i>
                ) : (
                  mark?.symbol && <i>{mark.symbol}</i>
                )}
              </span>
              <span className="popup-name">{name}</span>
            </button>
          );
        })}
        <span
          className="host-marker"
          style={rotation ? place(0) : undefined}
          data-rotated={!!rotation || undefined}
        >
          {portrait(host)}
          {host && <small>{host}</small>}Storyteller
        </span>
        {gaps &&
          Array.from({ length: slots }, (_, i) => (
            <button
              className="join-gap"
              key={'gap' + i}
              aria-label={
                'Between ' +
                (players[i - 1]?.name ?? (host || 'the Storyteller')) +
                ' and ' +
                (players[i]?.name ?? (host || 'the Storyteller'))
              }
              style={place(i + 0.5, 29)}
              onClick={() => gaps(i)}
            >
              +
            </button>
          ))}
        <div aria-live="polite">{children}</div>
      </div>
      {controls}
    </>
  );
}
