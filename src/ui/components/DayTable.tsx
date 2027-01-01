import type { ReactNode } from 'react';
import type { SeatView } from './SeatCircle';
import { Icon } from './LineIcon';
import { ReminderTokens } from './ReminderTokens';
import { markText, ribbonText, splitMarks } from './reminderLayout';
import { Drape } from './Drape';
import { storytellerSlotFor } from './seatLayout';

interface Place extends SeatView {
  portrait?: ReactNode;
}

// The same table draws the public square, private grimoire and design reference.
// The caller supplies only the information appropriate to this view.
export function DayTable({
  seats,
  storytellerSlot,
  storytellerName,
  portrait,
  selected,
  choose,
  children,
}: {
  seats: readonly Place[];
  storytellerSlot?: number | null | undefined;
  storytellerName?: string | undefined;
  portrait?: ReactNode;
  selected?: number | null;
  choose?: ((index: number) => void) | undefined;
  children?: ReactNode;
}) {
  const count = seats.length;
  const slots = count + 1;
  const host = storytellerSlotFor(count, storytellerSlot);
  const crowded = count > 10;
  const name = storytellerName?.trim();
  // Keep the Storyteller's actual slot. For an odd number of places the
  // default rotation centres their chair below the clock.
  function place(slot: number) {
    const index = (slot + slots - Math.floor(slots / 2)) % slots;
    const angle = Math.PI + (2 * Math.PI * index) / slots;
    const side = Math.sin(angle);
    const y = 50 - 41 * Math.cos(angle);
    const nudge = crowded && Math.abs(index - slots / 2) === 1.5 ? Math.sign(side) * 3 : 0;
    const room = crowded ? 0 : Math.max(0, 1 - Math.abs(y - 47) / 26) * 6;
    return { left: 50 + 41 * side + nudge + '%', top: y + room + '%' };
  }
  return (
    <div className="table" data-readonly={!choose || undefined}>
      <div
        className="circle"
        data-crowded={crowded || undefined}
        data-full={count >= 13 || undefined}
        data-packed={count >= 16 || undefined}
      >
        {children}
        <div
          className="story-seat"
          style={place(host)}
          role="img"
          aria-label={name ? name + ', the Storyteller' : 'Storyteller'}
        >
          <span className="medal">
            {portrait ?? (
              <span className="face">{name?.charAt(0).toUpperCase() || <Icon name="book" />}</span>
            )}
            {name && <Icon name="book" size={16} />}
          </span>
          {name && (
            <span className="seat-name" title={name}>
              {name}
            </span>
          )}
          <small>Storyteller</small>
        </div>
        {seats.map((s, i) => {
          const slot = (host + i + 1) % slots;
          const { ribbon: mark, tokens } = splitMarks(s.reminders);
          const label = [
            'Seat ' + s.seatNumber + ',',
            s.name,
            s.description,
            s.dead ? 'dead' : '',
            s.voteToken === undefined ? '' : s.voteToken ? 'vote available' : 'vote spent',
            ...(s.reminders?.map(markText) ?? []),
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <button
              type="button"
              key={s.key}
              data-slot={slot}
              className={'seat' + (s.dead ? ' dead' : '') + (s.ring ? ' ring-' + s.ring : '')}
              style={place(slot)}
              disabled={s.disabled || !choose}
              aria-pressed={selected === i || !!s.highlight}
              aria-disabled={!choose || undefined}
              aria-label={label}
              onClick={() => choose?.(i)}
            >
              <span className="medal">
                {s.token ??
                  s.portrait ??
                  (s.photo ? (
                    <img className="face" alt="" src={s.photo} draggable={false} />
                  ) : (
                    <span className="face">{s.name?.charAt(0).toUpperCase()}</span>
                  ))}
                {s.dead && <Drape />}
                {s.badge}
                <ReminderTokens marks={tokens} vote={s.voteToken !== undefined} />
                {s.voteToken !== undefined && (
                  <span className={'vote-dot' + (s.voteToken ? '' : ' used')} />
                )}
              </span>
              <span className="seat-name" title={s.name}>
                {s.name}
              </span>
              {mark && (
                <span
                  className={'seat-mark ' + mark.characterId}
                  data-status={mark.label.toLowerCase()}
                  data-poison={/poison/i.test(mark.label) || undefined}
                  title={s.reminders?.map(markText).join(', ')}
                >
                  {ribbonText(mark.label, count)}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function DiscussionDial({
  time,
  running,
  toggle,
  cue,
  waiting,
  low,
  expired,
  caption,
  extra,
}: {
  time: string;
  running: boolean;
  toggle: () => void;
  cue?: string;
  waiting?: boolean;
  low?: boolean;
  expired?: boolean;
  caption?: ReactNode;
  extra?: ReactNode;
}) {
  return (
    <button
      className="dial"
      data-running={running || undefined}
      onClick={toggle}
      aria-description={cue ? time + ' · ' + cue : time}
      aria-label={running ? 'Pause discussion' : 'Start discussion'}
    >
      {cue ? (
        <span className={'buddhist' + (waiting ? ' wait' : '')} role="status">
          {cue}
        </span>
      ) : (
        <span className="eyebrow">Discussion</span>
      )}
      <strong
        data-expired={expired || undefined}
        data-long={time.length > 6 || undefined}
        className={low ? 'time low' : 'time'}
      >
        {time}
      </strong>
      {extra}
      <small>
        {expired ? 'Time’s up · ' : ''}
        {caption ?? (running ? 'Tap to pause' : 'Tap to start')}
      </small>
    </button>
  );
}

export function DayHeading({
  shown,
  toggle,
  headingRef,
}: {
  shown: boolean;
  toggle: () => void;
  headingRef?: React.Ref<HTMLElement>;
}) {
  return (
    <section className="row day-heading" ref={headingRef}>
      <h2 className="rule">{shown ? 'Grimoire' : 'Town Square'}</h2>
      <button className="secondary" aria-pressed={shown} onClick={toggle}>
        <Icon name={shown ? 'hide' : 'eye'} />
        {shown ? 'Hide' : 'Show'} grimoire
      </button>
    </section>
  );
}

export function MinuteControls({
  adjust,
  expired,
}: {
  adjust: (s: number) => void;
  expired: boolean;
}) {
  return (
    <div className="timer-actions">
      <button disabled={expired} onClick={() => adjust(-60)}>
        −1 min
      </button>
      <button onClick={() => adjust(60)}>+1 min</button>
    </div>
  );
}
export function TableSafe() {
  return (
    <p className="safe">
      <Icon name="hide" size={16} />
      Roles hidden · Safe for the table
    </p>
  );
}
export function OpenNominations({ open }: { open: () => void }) {
  return (
    <button className="primary open-nominations" onClick={open}>
      Open nominations
      <Icon name="arrow" />
    </button>
  );
}
