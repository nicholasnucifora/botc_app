import { useState } from 'react';
import type { GameEvent } from '../../../engine/model/events';
import type { PlayerId } from '../../../engine/model/types';
import { countTeams, isTraveller, seatedPlayers } from '../../../engine/selectors/players';
import {
  expectedTeamCounts,
  MAX_PLAYERS,
  MIN_PLAYERS,
  type TeamCounts,
} from '../../../engine/setup/counts';
import { IssueList } from '../../components/IssueList';
import { SeatCircle, type SeatView } from '../../components/SeatCircle';
import { storytellerSlotFor } from '../../components/seatLayout';
import { grimoireSeat } from '../../components/grimoireSeat';
import { SeatSheet } from './SeatSheet';
import { useSetup } from './useSetup';

const TEAMS: ReadonlyArray<[keyof TeamCounts, string]> = [
  ['townsfolk', 'Townsfolk'],
  ['outsider', 'Outsiders'],
  ['minion', 'Minions'],
  ['demon', 'Demon'],
];

/** What a drag moves: the person (their token stays at the seat) or the token (person stays). */
type DragMode = 'people' | 'roles';

const STORYTELLER = Symbol('storyteller');

/**
 * The grimoire, dealt at random: drag people to where they're really sitting and tokens to
 * who really has them, and drag "You" to where you sit. Tap a seat for anything else.
 */
export function GrimoireStep() {
  const { state, issues, dispatch } = useSetup();
  const [sheetFor, setSheetFor] = useState<number | null>(null);
  const [mode, setMode] = useState<DragMode>('people');
  const players = seatedPlayers(state);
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
    id ? grimoireSeat(state.players[id]!, i) : { key: `empty-${i}`, seatNumber: i + 1 },
  );

  const counted = players.filter((p) => !isTraveller(p));
  const travellers = players.length - counted.length;
  const actual = countTeams(counted);
  const countedSeats = seats.length - travellers;
  const expected =
    countedSeats >= MIN_PLAYERS && countedSeats <= MAX_PLAYERS
      ? expectedTeamCounts(
          countedSeats,
          players.flatMap((p) => (p.characterId ? [p.characterId] : [])),
        )
      : null;

  return (
    <>
      <div className="counts" aria-label="Character counts">
        {TEAMS.map(([team, label]) => {
          const status = !expected ? '' : actual[team] === expected[team] ? 'ok' : 'off';
          return (
            <div key={team} className={`count ${status}`}>
              <strong>
                {actual[team]}
                {expected && <span className="muted">/{expected[team]}</span>}
              </strong>
              {label}
            </div>
          );
        })}
      </div>

      {seats.length === 0 ? (
        <p className="card" style={{ margin: 0 }}>
          Nobody's playing yet. Choose who's playing tonight on the home screen, then start a new
          game.
        </p>
      ) : (
        <>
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
            Drag “You” to where you sit. Tap a seat to pick a role that wasn't dealt, or to change
            or remove the person.
          </p>
        </>
      )}

      <IssueList issues={issues.filter((i) => i.section === 'grimoire')} />

      {sheetFor !== null && <SeatSheet startIndex={sheetFor} onClose={() => setSheetFor(null)} />}
    </>
  );
}
