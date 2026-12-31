import type { ReactNode } from 'react';
import { Face } from './People';
import { Drape, Icon } from './Art';

export function ChoiceCircle({
  players,
  picked = [],
  marks = [],
  ordered = false,
  animate = false,
  allowed = () => true,
  choose,
  children,
}: {
  players: { id: string; name: string; alive: boolean }[];
  picked?: string[];
  marks?: { id: string; label: string; kind: 'by' | 'target' | 'both' }[];
  ordered?: boolean;
  animate?: boolean;
  allowed?: (id: string) => boolean;
  choose: (id: string) => void;
  children?: ReactNode;
}) {
  return (
    <div className="pick-circle" data-swapping={animate || undefined}>
      {players.map(({ id, name, alive }, i) => {
        const angle = Math.PI + (2 * Math.PI * (i + 1)) / (players.length + 1);
        const selected = picked.includes(id);
        const mark = marks.find((m) => m.id === id);
        return (
          <button
            key={id}
            aria-pressed={selected}
            aria-label={name}
            data-mark={mark?.kind}
            aria-description={
              selected && ordered ? 'Choice ' + (picked.indexOf(id) + 1) : mark?.label
            }
            style={{
              left: 50 + 42 * Math.sin(angle) + '%',
              top: 50 - 42 * Math.cos(angle) + '%',
            }}
            onClick={() => choose(id)}
            disabled={!allowed(id)}
          >
            <span>
              <Face name={name} />
              {!alive && <Drape />}
              {selected && (
                <i>{ordered ? picked.indexOf(id) + 1 : <Icon name="check" size={12} />}</i>
              )}
            </span>
            {name}
          </button>
        );
      })}
      <span className="host-marker">
        <Face name="Robin" />
        <small>Robin</small>Storyteller
      </span>
      <div aria-live="polite">{children}</div>
    </div>
  );
}
