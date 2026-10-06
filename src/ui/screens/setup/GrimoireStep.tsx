import { useState } from 'react';
import { useSettings } from '../../../app/settings';
import type { GameEvent } from '../../../engine/model/events';
import type { PlayerId } from '../../../engine/model/types';
import { IssueList } from '../../components/IssueList';
import { SeatCircle, type SeatView } from '../../components/SeatCircle';
import { storytellerSlotFor } from '../../components/seatLayout';
import { grimoireSeat } from '../../components/grimoireSeat';
import { SeatSheet } from './SeatSheet';
import { useSetup } from './useSetup';
import { useHandout } from '../../../app/handout';
import { useNavigation } from '../../../app/navigation';

/** What a drag moves: the person (their token stays at the seat) or the token (person stays). */
type DragMode = 'people' | 'roles';

const STORYTELLER = Symbol('storyteller');

/**
 * The grimoire, dealt at random: drag people to where they're really sitting and tokens to
 * who really has them, and drag "You" to where you sit. Tap a seat for anything else.
 */
export function GrimoireStep() {
  const { state, issues, dispatch } = useSetup();
  const storytellerName = useSettings((s) => s.storytellerName);
  const [sheetFor, setSheetFor] = useState<number | null>(null);
  const [mode, setMode] = useState<DragMode>('people');
  const seats = state.seats;

  const dropSeat = (from: number, to: number) => {
    const a = seats[from];
    const b = seats[to];
    if (!a) return;
    const events: GameEvent[] = [];
    if (mode === 'people') {
      // The people swap seats; each seat keeps its token, so the characters swap too.
      const next = [...seats];
      [next[from], next[to]] = [b ?? null, a];
      events.push({ type: 'SeatsArranged', seats: next });
      if (b) events.push({ type: 'CharactersSwapped', playerIds: [a, b] });
    } else if (b) {
      events.push({ type: 'CharactersSwapped', playerIds: [a, b] });
    }
    if (events.length > 0) dispatch(...events);
  };

  /** Moves the Storyteller to another slot without changing anyone's neighbours. */
  const moveStoryteller = (toSlot: number) => {
    const slots = seats.length + 1;
    const st = storytellerSlotFor(seats.length, state.storytellerSlot);
    const ring: Array<PlayerId | null | typeof STORYTELLER> = Array.from({ length: slots });
    ring[st] = STORYTELLER;
    seats.forEach((id, i) => (ring[(st + 1 + i) % slots] = id));
    const others = ring.filter((x) => x !== STORYTELLER) as Array<PlayerId | null>;
    // Seat 1 is the first seat clockwise from the Storyteller's new slot.
    const next = [...others.slice(toSlot), ...others.slice(0, toSlot)];
    dispatch(
      { type: 'SeatsArranged', seats: next },
      { type: 'StorytellerPositioned', slot: toSlot },
    );
  };

  const views: SeatView[] = seats.map((id, i) =>
    id ? grimoireSeat(state.players[id]!, i, state) : { key: `empty-${i}`, seatNumber: i + 1 },
  );

  return (
    <>
      {seats.length === 0 ? (
        <p className="card" style={{ margin: 0 }}>
          Nobody's playing yet. Choose who's playing tonight on the home screen, then start a new
          game.
        </p>
      ) : (
        <>
          <HandoutCard />
          <div className="segmented" role="group" aria-label="What dragging moves">
            <button aria-pressed={mode === 'people'} onClick={() => setMode('people')}>
              Move people
            </button>
            <button aria-pressed={mode === 'roles'} onClick={() => setMode('roles')}>
              Move roles
            </button>
          </div>
          <SeatCircle
            seats={views}
            storytellerSlot={state.storytellerSlot}
            onSeatTap={setSheetFor}
            onSeatDrop={dropSeat}
            onStorytellerDrop={moveStoryteller}
            dragGhost={mode === 'people' ? 'name' : 'token'}
            storytellerName={storytellerName}
          >
            <strong style={{ color: 'var(--text)' }}>
              {mode === 'people' ? 'Drag people' : 'Drag roles'}
            </strong>
            <span>
              {mode === 'people'
                ? 'to where they sit. Tokens stay put.'
                : 'to who has them. People stay put.'}
            </span>
          </SeatCircle>
          <p className="muted" style={{ margin: 0, fontSize: '0.85rem' }}>
            Drag your name to where you sit. Tap a seat to see the role, set a Traveller's
            alignment, or replace the person.
          </p>
        </>
      )}

      <IssueList issues={issues.filter((i) => i.section === 'grimoire')} />

      {sheetFor !== null && <SeatSheet startIndex={sheetFor} onClose={() => setSheetFor(null)} />}
    </>
  );
}

/**
 * Optional: hand out characters on the phone instead of drawing tokens from the bag. Players come
 * up clockwise, so each character lands at the right seat and only people need moving after.
 */
function HandoutCard() {
  const { state, issues } = useSetup();
  const navigate = useNavigation((s) => s.navigate);
  const progress = useHandout((s) => s.progress);
  const save = useHandout((s) => s.set);
  const ready =
    state.seats.length > 0 &&
    !state.seats.includes(null) &&
    state.seating.every((id) => state.players[id]?.characterId) &&
    !issues.some((i) => i.section === 'bag' && i.severity === 'error');
  const inProgress = progress?.gameId === state.id && progress.stage !== 'done';
  const start = (fresh: boolean) => {
    if (fresh) save({ gameId: state.id, seat: 0, stage: 'menu', again: false });
    navigate({ name: 'handout', gameId: state.id });
  };

  return (
    <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <strong>Hand out characters on the phone</strong>
      <span className="muted" style={{ fontSize: '0.9rem' }}>
        Optional, instead of the bag: players come up clockwise from you and the phone shows each
        their character. They land at the right seats, so afterwards you only move people.
      </span>
      {!ready && (
        <span className="muted" style={{ fontSize: '0.85rem' }}>
          Finish choosing the characters first (Characters step).
        </span>
      )}
      <div className="row">
        {inProgress ? (
          <>
            <button className="grow primary" disabled={!ready} onClick={() => start(false)}>
              Continue (seat {progress.seat + 1})
            </button>
            <button className="grow" disabled={!ready} onClick={() => start(true)}>
              Start again
            </button>
          </>
        ) : (
          <button
            className="grow primary"
            disabled={!ready}
            style={{ opacity: ready ? 1 : 0.5 }}
            onClick={() => start(true)}
          >
            Hand out characters
          </button>
        )}
      </div>
    </section>
  );
}
