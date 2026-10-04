import { useState } from 'react';
import {
  characterOf,
  countTeams,
  isTraveller,
  seatedPlayers,
} from '../../../engine/selectors/players';
import {
  expectedTeamCounts,
  MAX_PLAYERS,
  MIN_PLAYERS,
  type TeamCounts,
} from '../../../engine/setup/counts';
import { IssueList } from '../../components/IssueList';
import { SeatCircle } from '../../components/SeatCircle';
import { characterSummary, grimoireSeat } from '../../components/grimoireSeat';
import { CharacterPicker } from './CharacterPicker';
import { useSetup } from './useSetup';

const TEAMS: ReadonlyArray<[keyof TeamCounts, string]> = [
  ['townsfolk', 'Townsfolk'],
  ['outsider', 'Outsiders'],
  ['minion', 'Minions'],
  ['demon', 'Demon'],
];

export function CharactersStep() {
  const { state, issues } = useSetup();
  const [pickerFor, setPickerFor] = useState<string | null>(null);
  const players = seatedPlayers(state);

  if (players.length === 0) {
    return <p className="card muted">Add the players first.</p>;
  }

  const counted = players.filter((p) => !isTraveller(p));
  const travellers = players.length - counted.length;
  const actual = countTeams(counted);
  const inRange = counted.length >= MIN_PLAYERS && counted.length <= MAX_PLAYERS;
  const expected = inRange
    ? expectedTeamCounts(
        counted.length,
        players.flatMap((p) => (p.characterId ? [p.characterId] : [])),
      )
    : null;
  const assigned = players.filter((p) => characterOf(p)).length;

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

      <SeatCircle seats={players.map(grimoireSeat)} onSeatTap={setPickerFor}>
        <span>
          {counted.length} players
          {travellers > 0 && ` + ${travellers} Traveller${travellers > 1 ? 's' : ''}`}
        </span>
        <span>
          {assigned < players.length
            ? 'Tap a seat to choose their character'
            : 'Everyone has a character'}
        </span>
      </SeatCircle>

      <IssueList issues={issues.filter((i) => i.section === 'characters')} />

      <ol className="list">
        {players.map((p, i) => (
          <li key={p.id}>
            <button className="list-button" onClick={() => setPickerFor(p.id)}>
              <span>
                <span className="muted">{i + 1}.</span> {p.name}
              </span>
              <span className={characterOf(p) ? '' : 'muted'} style={{ textAlign: 'right' }}>
                {characterSummary(p)}
              </span>
            </button>
          </li>
        ))}
      </ol>

      {pickerFor && <CharacterPicker playerId={pickerFor} onClose={() => setPickerFor(null)} />}
    </>
  );
}
