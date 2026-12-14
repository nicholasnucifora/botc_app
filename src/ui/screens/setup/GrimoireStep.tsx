import { useState } from 'react';
import { usePlayerPhotos } from '../../../app/friends';
import { useHandout } from '../../../app/handout';
import { useNavigation } from '../../../app/navigation';
import { useGameStorytellerName } from '../../../app/storyteller';
import type { GameEvent } from '../../../engine/model/events';
import { GrimoireView } from '../../components/GrimoireView';
import { IssueList } from '../../components/IssueList';
import { SeatCircle, type SeatView } from '../../components/SeatCircle';
import { storytellerSlotFor } from '../../components/seatLayout';
import { grimoireSeat } from '../../components/grimoireSeat';
import { SeatSheet } from './SeatSheet';
import { TravellerAlignments } from './TravellerAlignments';
import { useSetup } from './useSetup';

/** What a drag moves: the person (their token stays at the seat) or the token (person stays). */
type DragMode = 'people' | 'roles';

/**
 * The two parts of the step: seating people (names only), then the characters (handed out on
 * the phone, or placed by dragging). Remembered per game while the app is open.
 */
type Stage = 'seats' | 'roles';
const stageByGame = new Map<string, Stage>();

/**
 * The grimoire. First everyone is put where they really sit (names only), and the Storyteller
 * where they sit. Then the characters: handed out on the phone (which fixes them at their seats)
 * or dragged to who really has them.
 */
export function GrimoireStep({ onNext }: { onNext: () => void }) {
  const { state } = useSetup();
  if (state.handedOut) return <HandedOutGrimoire onNext={onNext} />;
  return <ArrangeGrimoire onNext={onNext} />;
}

/** After handing out on the phone: seats and characters are set; it's just for looking. */
function HandedOutGrimoire({ onNext }: { onNext: () => void }) {
  const { state, issues } = useSetup();
  return (
    <>
      <p className="notice ok">
        Characters were handed out on the phone, so everyone's seat and character are set. (Undo if
        something went wrong.)
      </p>
      <GrimoireView state={state} bluffs="none" />
      <TravellerAlignments />
      <IssueList issues={issues.filter((i) => i.section === 'grimoire')} />
      <button className="primary" onClick={onNext}>
        Next: Night 1
      </button>
    </>
  );
}

function ArrangeGrimoire({ onNext }: { onNext: () => void }) {
  const { state, issues, dispatch } = useSetup();
  const storytellerName = useGameStorytellerName(state);
  const [sheetFor, setSheetFor] = useState<number | null>(null);
  const [stage, setStageState] = useState<Stage>(stageByGame.get(state.id) ?? 'seats');
  const [mode, setMode] = useState<DragMode>('roles');
  const seats = state.seats;
  const photos = usePlayerPhotos(Object.values(state.players));
  const setStage = (next: Stage) => {
    stageByGame.set(state.id, next);
    setStageState(next);
    window.scrollTo(0, 0);
  };

  const dropSeat = (from: number, to: number) => {
    const a = seats[from];
    const b = seats[to];
    if (!a) return;
    const events: GameEvent[] = [];
    if (stage === 'seats') {
      // Just the people: characters aren't shown yet, so they simply go with them.
      const next = [...seats];
      [next[from], next[to]] = [b ?? null, a];
      events.push({ type: 'SeatsArranged', seats: next });
    } else if (mode === 'people') {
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

  /**
   * Moves the Storyteller round the circle, and everyone turns with them: nobody's neighbours
   * change (the Storyteller's included). To sit the Storyteller between other people, move the
   * people.
   */
  const moveStoryteller = (toSlot: number) => {
    if (toSlot === storytellerSlotFor(seats.length, state.storytellerSlot)) return;
    dispatch({ type: 'StorytellerPositioned', slot: toSlot });
  };

  if (seats.length === 0) {
    return (
      <p className="card" style={{ margin: 0 }}>
        Nobody's playing yet. Choose who's playing tonight on the home screen, then start a new
        game.
      </p>
    );
  }

  const views: SeatView[] = seats.map((id, i) => {
    if (!id) return { key: `empty-${i}`, seatNumber: i + 1 };
    // Seating people: names (and photos) only, no characters yet. And who can re-roll when
    // they're handed out (a house rule).
    const rerolls = state.rerollsAllowed[id] ?? 0;
    const side = state.drawSide[id];
    const houseRules = [
      side?.toUpperCase(),
      rerolls > 0 && `RE-ROLL${rerolls > 1 ? ` ×${rerolls}` : ''}`,
    ].filter(Boolean);
    return stage === 'seats'
      ? {
          key: id,
          name: state.players[id]!.name,
          seatNumber: i + 1,
          ...(photos[id] && { photo: photos[id] }),
          ...(houseRules.length > 0 && {
            badge: (
              <span className={`seat-badge ${side ?? 'reroll'}`}>{houseRules.join(' · ')}</span>
            ),
          }),
        }
      : grimoireSeat(state.players[id]!, i, state);
  });
  const draggingPeople = stage === 'seats' || mode === 'people';

  return (
    <>
      {stage === 'seats' ? (
        <p style={{ margin: 0 }}>
          <strong>First, seat everyone.</strong>{' '}
          <span className="muted">
            Drag names to where people really sit, and {storytellerName || 'your name'} to where you
            sit.
          </span>
        </p>
      ) : (
        <>
          <button
            className="chip"
            style={{ alignSelf: 'flex-start' }}
            onClick={() => setStage('seats')}
          >
            ‹ Back to seating
          </button>
          <div className="segmented" role="group" aria-label="What dragging moves">
            <button aria-pressed={mode === 'people'} onClick={() => setMode('people')}>
              Move people
            </button>
            <button aria-pressed={mode === 'roles'} onClick={() => setMode('roles')}>
              Move roles
            </button>
          </div>
        </>
      )}
      <SeatCircle
        seats={views}
        storytellerSlot={state.storytellerSlot}
        onSeatTap={setSheetFor}
        onSeatDrop={dropSeat}
        onStorytellerDrop={moveStoryteller}
        dragGhost={draggingPeople ? 'name' : 'token'}
        storytellerName={storytellerName}
      >
        <strong style={{ color: 'var(--text)' }}>
          {draggingPeople ? 'Drag people' : 'Drag roles'}
        </strong>
        <span>
          {stage === 'seats'
            ? 'to where they sit.'
            : mode === 'people'
              ? 'to where they sit. Tokens stay put.'
              : 'to who has them. People stay put.'}
        </span>
      </SeatCircle>

      {stage === 'seats' ? (
        <>
          <div className="section-title" style={{ margin: 0 }}>
            Then the characters
          </div>
          <HandoutCard />
          <button onClick={() => setStage('roles')}>Place the characters myself (drag them)</button>
        </>
      ) : (
        <>
          <p className="muted" style={{ margin: 0, fontSize: '0.85rem' }}>
            Tap a seat to see the role, set a Traveller's alignment, or replace the person.
          </p>
          <IssueList issues={issues.filter((i) => i.section === 'grimoire')} />
          <button className="primary" onClick={onNext}>
            Next: Night 1
          </button>
        </>
      )}

      {sheetFor !== null && <SeatSheet startIndex={sheetFor} onClose={() => setSheetFor(null)} />}
    </>
  );
}

/**
 * Hand out characters on the phone: players come up (or pass it round) clockwise, so each
 * character lands at the right seat. Afterwards seats and characters are set.
 */
function HandoutCard() {
  const { state, issues } = useSetup();
  const navigate = useNavigation((s) => s.navigate);
  const progress = useHandout((s) => s.progress);
  const save = useHandout((s) => s.set);
  const ready =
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
        Quickest: the phone shows each player their character, clockwise from you, so every
        character lands at the right seat. Or use the bag and place them yourself.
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
