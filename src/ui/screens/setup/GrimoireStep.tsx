import { useState } from 'react';
import type { PlayerId } from '../../../engine/model/types';
import { countTeams, isTraveller, seatedPlayers } from '../../../engine/selectors/players';
import {
  expectedTeamCounts,
  MAX_PLAYERS,
  MAX_TRAVELLERS,
  MIN_PLAYERS,
  type TeamCounts,
} from '../../../engine/setup/counts';
import { IssueList } from '../../components/IssueList';
import { SeatCircle, type SeatView } from '../../components/SeatCircle';
import { grimoireSeat } from '../../components/grimoireSeat';
import { SeatSheet } from './SeatSheet';
import { useSetup } from './useSetup';

const TEAMS: ReadonlyArray<[keyof TeamCounts, string]> = [
  ['townsfolk', 'Townsfolk'],
  ['outsider', 'Outsiders'],
  ['minion', 'Minions'],
  ['demon', 'Demon'],
];

const MAX_SEATS = MAX_PLAYERS + MAX_TRAVELLERS;

/**
 * The grimoire: tap a seat to say who sits there and their character, drag a seat onto another
 * to swap them, and rotate the table so it matches where the Storyteller sits.
 */
export function GrimoireStep() {
  const { state, issues, dispatch } = useSetup();
  const [sheetFor, setSheetFor] = useState<number | null>(null);
  const players = seatedPlayers(state);
  const seats = state.seats;

  const arrange = (next: Array<PlayerId | null>) =>
    dispatch({ type: 'SeatsArranged', seats: next });
  const swap = (from: number, to: number) => {
    const next = [...seats];
    [next[from], next[to]] = [next[to]!, next[from]!];
    arrange(next);
  };
  // Everyone moves one seat round the table (seat numbers count from the Storyteller).
  const rotate = (direction: 1 | -1) =>
    arrange(
      direction === 1
        ? [...seats.slice(-1), ...seats.slice(0, -1)]
        : [...seats.slice(1), seats[0]!],
    );
  const lastEmpty = seats.lastIndexOf(null);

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
  const filled = seats.filter(Boolean).length;
  const done = players.filter((p) => p.characterId).length;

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
          No seats yet. Switch on who's playing tonight in your player list on the home screen, or
          add seats here.
        </p>
      ) : (
        <SeatCircle seats={views} onSeatTap={setSheetFor} onSwap={swap}>
          <strong style={{ color: 'var(--text)' }}>
            {filled}/{seats.length} seated
          </strong>
          <span>{done < seats.length ? 'Tap a seat to fill it' : 'All characters in'}</span>
        </SeatCircle>
      )}

      <div className="row" style={{ flexWrap: 'wrap' }}>
        <button
          className="grow"
          onClick={() => rotate(-1)}
          disabled={seats.length < 2}
          aria-label="Rotate everyone one seat anticlockwise"
        >
          ↺
        </button>
        <button
          className="grow"
          onClick={() => rotate(1)}
          disabled={seats.length < 2}
          aria-label="Rotate everyone one seat clockwise"
        >
          ↻
        </button>
        <button
          className="grow"
          onClick={() => arrange(seats.filter((_, i) => i !== lastEmpty))}
          disabled={lastEmpty === -1}
          style={{ opacity: lastEmpty === -1 ? 0.4 : 1 }}
        >
          − Seat
        </button>
        <button
          className="grow"
          onClick={() => arrange([...seats, null])}
          disabled={seats.length >= MAX_SEATS}
        >
          + Seat
        </button>
      </div>
      <p className="muted" style={{ margin: 0, fontSize: '0.85rem' }}>
        ↺ ↻ rotate the table until it matches where you sit. Seat 1 is the first person clockwise
        from you. Drag one person onto another to swap them.
      </p>

      <IssueList issues={issues.filter((i) => i.section === 'grimoire')} />

      {sheetFor !== null && <SeatSheet startIndex={sheetFor} onClose={() => setSheetFor(null)} />}
    </>
  );
}
