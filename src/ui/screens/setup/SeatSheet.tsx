import { useState, type FormEvent } from 'react';
import { useFriends } from '../../../app/friends';
import { newId } from '../../../app/ids';
import { useStoryteller } from '../../../app/storyteller';
import { getCharacter } from '../../../data/characters';
import type { GameEvent } from '../../../engine/model/events';
import type { GameState, PlayerState } from '../../../engine/model/state';
import type { Alignment } from '../../../engine/model/types';
import { seatedPlayers } from '../../../engine/selectors/players';
import { CharacterToken } from '../../components/CharacterToken';
import { useSetup } from './useSetup';
import { TermText } from '../../components/Terms';

/**
 * One seat: the role's details for reference, a Traveller's alignment, and changing who sits
 * here. Roles come from the bag, so they're moved by dragging, not picked here.
 */
export function SeatSheet({ startIndex, onClose }: { startIndex: number; onClose: () => void }) {
  const { state, dispatch } = useSetup();
  const playerId = state.seats[startIndex] ?? null;
  const player = playerId ? state.players[playerId] : undefined;
  const [choosingPerson, setChoosingPerson] = useState(!player);

  const character = player?.characterId ? getCharacter(player.characterId) : undefined;
  const believed = player?.believedCharacterId
    ? getCharacter(player.believedCharacterId)
    : undefined;

  /** Seat someone here: a new person in an empty seat, or replacing who's here (keeping the role). */
  const seatPerson = (name: string, rosterId: string | null) => {
    const newPlayerId = newId();
    const events: GameEvent[] = [];
    if (player) events.push({ type: 'PlayerUnseated', playerId: player.id });
    events.push({
      type: 'PlayerSat',
      playerId: newPlayerId,
      name,
      rosterId,
      seatIndex: startIndex,
    });
    if (player) events.push(...roleEvents(player, newPlayerId));
    dispatch(...events);
    onClose();
  };

  const setAlignment = (alignment: Alignment) =>
    playerId && dispatch({ type: 'TravellerAlignmentSet', playerId, alignment });

  let body;
  if (choosingPerson) {
    body = (
      <>
        {player && (
          <p className="muted" style={{ margin: 0 }}>
            They take over this seat and its token.
          </p>
        )}
        <WhoSitsHere state={state} onPick={seatPerson} />
        {player && <button onClick={() => setChoosingPerson(false)}>Cancel</button>}
      </>
    );
  } else {
    body = (
      <>
        {character ? (
          <div className="card" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <CharacterToken
              character={character.id === 'drunk' && believed ? believed : character}
              size={72}
            />
            <div>
              <div style={{ fontWeight: 600, fontSize: '1.1rem' }}>{character.name}</div>
              {character.id === 'drunk' && believed && (
                <div style={{ color: 'var(--warn)' }}>Thinks they're the {believed.name}</div>
              )}
              <div className="muted" style={{ fontSize: '0.9rem' }}>
                <TermText text={character.ability} scope="ability" />
              </div>
            </div>
          </div>
        ) : (
          <p className="issue warning">
            No role yet: add one on the Characters step, then drag it here.
          </p>
        )}

        {character?.team === 'traveller' && (
          <div>
            <div className="section-title">Traveller alignment (your choice)</div>
            <div className="segmented" role="group" aria-label="Traveller alignment">
              <button
                aria-pressed={player?.travellerAlignment === 'good'}
                onClick={() => setAlignment('good')}
              >
                Good
              </button>
              <button
                aria-pressed={player?.travellerAlignment === 'evil'}
                onClick={() => setAlignment('evil')}
              >
                Evil
              </button>
            </div>
          </div>
        )}

        <p className="muted" style={{ margin: 0, fontSize: '0.85rem' }}>
          To change which roles are in play, go to the Characters step. To give this role to someone
          else, drag it on the circle.
        </p>

        <div className="row">
          <button className="grow" onClick={() => setChoosingPerson(true)}>
            Replace person
          </button>
          {playerId && (
            <button
              className="grow danger-text"
              onClick={() => {
                dispatch({ type: 'PlayerRemoved', playerId });
                onClose();
              }}
            >
              Remove from game
            </button>
          )}
        </div>
        {player && <RerollSetting player={player} />}
        {player && <SideSetting player={player} />}
      </>
    );
  }

  const title = choosingPerson
    ? player
      ? `Who replaces ${player.name}?`
      : 'Who sits here?'
    : (player?.name ?? 'Empty seat');

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label={title}>
      <div className="overlay-header">
        <div className="grow">
          <div className="muted" style={{ fontSize: '0.85rem' }}>
            Seat {startIndex + 1}
          </div>
          <div style={{ fontWeight: 600 }}>{title}</div>
        </div>
        <button onClick={onClose}>Done</button>
      </div>
      <div className="overlay-body">{body}</div>
    </div>
  );
}

/** More than this and they could just keep drawing until they get what they want. */
const MAX_REROLLS = 3;

/**
 * Re-rolls, a house rule some groups play with (not in the official rules): when characters are
 * handed out on the phone, this player can put theirs back and draw a different one. Off unless
 * set, and set for one player at a time.
 */
function RerollSetting({ player }: { player: PlayerState }) {
  const { state, dispatch } = useSetup();
  const allowed = state.rerollsAllowed[player.id] ?? 0;
  const set = (rerolls: number) =>
    dispatch({ type: 'RerollsAllowed', playerId: player.id, rerolls });
  if (allowed === 0) return <button onClick={() => set(1)}>Allow a re-roll</button>;
  return (
    <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div className="row">
        <strong className="grow">
          {allowed === 1 ? '1 re-roll' : `${allowed} re-rolls`} for {player.name}
        </strong>
        <button
          className="icon-button"
          aria-label={allowed === 1 ? 'No re-roll' : 'One fewer re-roll'}
          onClick={() => set(allowed - 1)}
        >
          −
        </button>
        <button
          className="icon-button"
          aria-label="One more re-roll"
          disabled={allowed >= MAX_REROLLS}
          style={{ opacity: allowed >= MAX_REROLLS ? 0.4 : 1 }}
          onClick={() => set(allowed + 1)}
        >
          +
        </button>
      </div>
      <span className="muted" style={{ fontSize: '0.85rem' }}>
        When you hand out characters on the phone, they can put theirs back and draw a different
        one. Not in the official rules.
      </span>
    </section>
  );
}

/**
 * Another house rule (not in the official rules): when characters are handed out on the phone,
 * this player draws a good (or evil) character, if there's one left. Off unless set.
 */
function SideSetting({ player }: { player: PlayerState }) {
  const { state, dispatch } = useSetup();
  const side = state.drawSide[player.id] ?? null;
  const [open, setOpen] = useState(side !== null);
  const set = (alignment: Alignment | null) =>
    dispatch({ type: 'DrawSideSet', playerId: player.id, alignment });
  if (!open) return <button onClick={() => setOpen(true)}>Make them good or evil</button>;
  return (
    <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div className="row">
        <strong className="grow">{player.name} draws</strong>
        <button
          className="link-button"
          onClick={() => {
            if (side) set(null);
            setOpen(false);
          }}
        >
          {side ? 'Turn off' : 'Cancel'}
        </button>
      </div>
      <div className="segmented" role="group" aria-label={`${player.name} draws`}>
        <button aria-pressed={side === 'good'} onClick={() => set('good')}>
          Good
        </button>
        <button aria-pressed={side === 'evil'} onClick={() => set('evil')}>
          Evil
        </button>
      </div>
      <span className="muted" style={{ fontSize: '0.85rem' }}>
        {side
          ? `When you hand out characters on the phone, they draw ${side === 'evil' ? 'an evil' : 'a good'} character if there's one left. If not, they get whatever is. Not in the official rules.`
          : "Choose a side. When you hand out characters on the phone, they'll draw a character from it if there's one left. Not in the official rules."}
      </span>
    </section>
  );
}

/** Events that give a new player the same role as an old one. */
function roleEvents(from: PlayerState, toId: string): GameEvent[] {
  if (!from.characterId) return [];
  const events: GameEvent[] = [
    { type: 'CharacterAssigned', playerId: toId, characterId: from.characterId },
  ];
  if (from.characterId === 'drunk' && from.believedCharacterId) {
    events.push({
      type: 'DrunkCharacterChosen',
      playerId: toId,
      believedCharacterId: from.believedCharacterId,
    });
  }
  if (from.travellerAlignment) {
    events.push({
      type: 'TravellerAlignmentSet',
      playerId: toId,
      alignment: from.travellerAlignment,
    });
  }
  return events;
}

/** Friends not already in the game (or running it), plus a way to add someone new. */
function WhoSitsHere({
  state,
  onPick,
}: {
  state: GameState;
  onPick: (name: string, rosterId: string | null) => void;
}) {
  const friends = useFriends((s) => s.friends) ?? [];
  const addFriend = useFriends((s) => s.add);
  const setActive = useFriends((s) => s.setActive);
  const storyteller = useStoryteller();
  const [name, setName] = useState('');
  const seatedRosterIds = new Set(seatedPlayers(state).map((p) => p.rosterId));
  const available = friends.filter((f) => !seatedRosterIds.has(f.id) && f.id !== storyteller?.id);

  const addNew = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    const friend = addFriend(trimmed);
    onPick(friend.name, friend.id);
  };

  return (
    <>
      {available.length > 0 && (
        <div className="chip-row">
          {available.map((f) => (
            <button
              key={f.id}
              className="chip"
              style={{ fontSize: '1.05rem', minHeight: 48, opacity: f.active ? 1 : 0.6 }}
              onClick={() => {
                if (!f.active) setActive(f.id, true);
                onPick(f.name, f.id);
              }}
            >
              {f.name}
            </button>
          ))}
        </div>
      )}
      <form className="row" onSubmit={addNew}>
        <input
          className="text-input grow"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Someone new"
          autoCapitalize="words"
          autoComplete="off"
          aria-label="New player's name"
        />
        <button type="submit">Add</button>
      </form>
    </>
  );
}
