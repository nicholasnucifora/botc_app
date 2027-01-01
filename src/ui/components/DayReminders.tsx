import { useState, type ReactNode } from 'react';
import type { NoteAct, NoteMark } from '../../engine/day/notices';
import { Art } from './GuideControls';
import { Icon } from './LineIcon';

interface Reminder {
  icon: string;
  content: ReactNode;
  act?: NoteAct | undefined;
  mark?: NoteMark | undefined;
  priority?: boolean;
}

export function DayReminders({
  items,
  onAct,
  onMark,
}: {
  items: Reminder[];
  onAct: (act: NoteAct) => void;
  onMark: (mark: NoteMark) => void;
}) {
  const [expanded, more] = useState(false);
  if (!items.length) return null;
  // Keep immediate decisions above the fold. Never throw away private warnings.
  const priority = (n: Reminder) =>
    n.act?.kind === 'moonchild'
      ? 5
      : n.act?.kind === 'virgin'
        ? 4
        : n.priority
          ? 3
          : n.act
            ? 2
            : n.mark
              ? 1
              : 0;
  const ordered = [...items].sort((a, b) => priority(b) - priority(a));
  const remaining = ordered.length - 3;
  return (
    <section className="reminders">
      <h3>Things to watch{remaining > 0 ? ' · ' + ordered.length : ''}</h3>
      {(expanded ? ordered : ordered.slice(0, 3)).map(({ icon, content, act, mark }, i) => (
        <div key={icon + i}>
          <Art id={icon} />
          <div>
            <p>{content}</p>
            {act && (
              <button className="note-action" onClick={() => onAct(act)}>
                {act.label}
                <Icon name="arrow" size={16} />
              </button>
            )}
            {mark && (
              <button className="note-mark" onClick={() => onMark(mark)}>
                {mark.label}
              </button>
            )}
          </div>
        </div>
      ))}
      {remaining > 0 && (
        <button className="more-notes" aria-expanded={expanded} onClick={() => more(!expanded)}>
          {expanded
            ? 'Show fewer reminders'
            : 'Show ' + remaining + ' more reminder' + (remaining === 1 ? '' : 's')}
          <Icon name="down" size={15} />
        </button>
      )}
    </section>
  );
}
