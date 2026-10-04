import { useState, type FormEvent } from 'react';
import { useFriends } from '../../../app/friends';
import { useGameStore } from '../../../app/gameStore';
import { newId } from '../../../app/ids';
import { getCharacter, TRAVELLERS } from '../../../data/characters';
import type { CharacterDef } from '../../../data/schema';
import type { GameEvent } from '../../../engine/model/events';
import type { GameState } from '../../../engine/model/state';
import type { Alignment } from '../../../engine/model/types';
import { playerLabel, seatedPlayers } from '../../../engine/selectors/players';
import { CharacterGrid, type CharacterChoice } from '../../components/CharacterGrid';
import { useSetup } from './useSetup';

type Stage =
  | { kind: 'who' }
  | { kind: 'character' }
  /** Confirm taking a character away from the player who has it. */
  | { kind: 'move'; character: CharacterDef; fromId: string }
  /** Pick the Townsfolk the Drunk believes they are. */
  | { kind: 'drunk'; pending: GameEvent[] }
  | { kind: 'traveller'; character: CharacterDef; pending: GameEvent[] };

/**
 * Fills in one seat in a single motion: who sits there, then their character (plus the Drunk's
 * believed Townsfolk or a Traveller's alignment). Then it moves on to the next unfinished seat
 * clockwise, so the Storyteller can go round the grimoire without closing anything.
 */
export function SeatSheet({ startIndex, onClose }: { startIndex: number; onClose: () => void }) {
  const { state, script, dispatch } = useSetup();
  const [index, setIndex] = useState(startIndex);
  const [stage, setStage] = useState<Stage>(
    state.seats[startIndex] ? { kind: 'character' } : { kind: 'who' },
  );
  const [showTravellers, setShowTravellers] = useState(false);
  const playerId = state.seats[index] ?? null;
  const player = playerId ? state.players[playerId] : undefined;
  const players = seatedPlayers(state);

  const goToSeat = (i: number, current: GameState) => {
    setIndex(i);
    setStage(current.seats[i] ? { kind: 'character' } : { kind: 'who' });
    setShowTravellers(false);
  };

  /** Records the events, then moves on to the next unfinished seat (or closes). */
  const finish = (...events: GameEvent[]) => {
    dispatch(...events);
    const after = useGameStore.getState().state!;
    const next = nextUnfinishedSeat(after, index);
    if (next === null) onClose();
    else goToSeat(next, after);
  };

  const holderOf = (id: string) => players.find((p) => p.characterId === id && p.id !== playerId);

  /** Assign, after any follow-up questions the character needs. */
  const proceed = (character: CharacterDef, pending: GameEvent[]) => {
    if (!playerId) return;
    const assign: GameEvent = { type: 'CharacterAssigned', playerId, characterId: character.id };
    if (character.id === 'drunk') setStage({ kind: 'drunk', pending: [...pending, assign] });
    else if (character.team === 'traveller') {
      setStage({ kind: 'traveller', character, pending: [...pending, assign] });
    } else finish(...pending, assign);
  };

  const choose = (character: CharacterDef) => {
    const holder = holderOf(character.id);
    if (holder) setStage({ kind: 'move', character, fromId: holder.id });
    else proceed(character, []);
  };

  const choiceFor = (character: CharacterDef): CharacterChoice => {
    const holder = holderOf(character.id);
    const drunk = players.find(
      (p) => p.characterId === 'drunk' && p.believedCharacterId === character.id,
    );
    const note = holder ? holder.name : drunk ? `${drunk.name} (Drunk) thinks` : undefined;
    return {
      character,
      taken: Boolean(holder),
      selected: player?.characterId === character.id,
      ...(note && { note }),
    };
  };

  let title: string;
  let body;

  if (stage.kind === 'who') {
    title = 'Who sits here?';
    body = (
      <WhoSitsHere
        state={state}
        onPick={(name, rosterId) => {
          dispatch({ type: 'PlayerSat', playerId: newId(), name, rosterId, seatIndex: index });
          setStage({ kind: 'character' });
        }}
      />
    );
  } else if (stage.kind === 'move') {
    title = 'Move character?';
    body = (
      <>
        <p className="card" style={{ margin: 0 }}>
          {playerLabel(state, stage.fromId)} already has the {stage.character.name}. Give it to{' '}
          {player?.name} instead? {state.players[stage.fromId]?.name} will have no character.
        </p>
        <button
          className="primary"
          onClick={() =>
            proceed(stage.character, [{ type: 'CharacterCleared', playerId: stage.fromId }])
          }
        >
          Move to {player?.name}
        </button>
        <button onClick={() => setStage({ kind: 'character' })}>Cancel</button>
      </>
    );
  } else if (stage.kind === 'drunk') {
    title = `Which Townsfolk does ${player?.name} think they are?`;
    const options = script.characterIds
      .map(getCharacter)
      .filter((c) => c.team === 'townsfolk' && !holderOf(c.id))
      .filter((c) => !players.some((p) => p.id !== playerId && p.believedCharacterId === c.id));
    body = (
      <>
        <p className="muted" style={{ margin: 0 }}>
          The Townsfolk token you put in the bag instead of the Drunk. Only Townsfolk not in play
          are listed.
        </p>
        <CharacterGrid
          choices={options.map((c) => ({
            character: c,
            selected: player?.believedCharacterId === c.id,
          }))}
          onPick={(c) =>
            finish(...stage.pending, {
              type: 'DrunkCharacterChosen',
              playerId: playerId!,
              believedCharacterId: c.id,
            })
          }
        />
      </>
    );
  } else if (stage.kind === 'traveller') {
    title = `Is ${player?.name} a good or evil ${stage.character.name}?`;
    const pick = (alignment: Alignment) =>
      finish(...stage.pending, { type: 'TravellerAlignmentSet', playerId: playerId!, alignment });
    body = (
      <>
        <p className="muted" style={{ margin: 0 }}>
          You choose a Traveller's alignment. Evil Travellers learn who the Demon is.
        </p>
        <button onClick={() => pick('good')}>Good</button>
        <button onClick={() => pick('evil')}>Evil</button>
      </>
    );
  } else {
    title = player ? `${player.name}'s character` : 'Character';
    const current = player?.characterId ? getCharacter(player.characterId) : undefined;
    // Trouble Brewing's own Travellers first, then the rest alphabetically.
    const travellers = [...TRAVELLERS].sort(
      (a, b) =>
        Number(b.edition === 'tb') - Number(a.edition === 'tb') || a.name.localeCompare(b.name),
    );
    body = (
      <>
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <button
            className="grow"
            onClick={() => {
              if (playerId) dispatch({ type: 'PlayerUnseated', playerId });
              setStage({ kind: 'who' });
            }}
          >
            Change person
          </button>
          {current?.id === 'drunk' && (
            <button className="grow" onClick={() => setStage({ kind: 'drunk', pending: [] })}>
              Drunk thinks they're…
            </button>
          )}
          {current?.team === 'traveller' && (
            <button
              className="grow"
              onClick={() => setStage({ kind: 'traveller', character: current, pending: [] })}
            >
              Good or evil
            </button>
          )}
          {current && (
            <button
              className="grow danger-text"
              onClick={() => playerId && dispatch({ type: 'CharacterCleared', playerId })}
            >
              Clear character
            </button>
          )}
        </div>
        <CharacterGrid
          choices={[
            ...script.characterIds.map(getCharacter).map(choiceFor),
            ...(showTravellers ? travellers.map(choiceFor) : []),
          ]}
          onPick={choose}
        />
        <button onClick={() => setShowTravellers((v) => !v)}>
          {showTravellers ? 'Hide Travellers' : `Show Travellers (${travellers.length})`}
        </button>
      </>
    );
  }

  const n = state.seats.length;
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label={title}>
      <div className="overlay-header">
        <div className="grow">
          <div className="muted" style={{ fontSize: '0.85rem' }}>
            Seat {index + 1} of {n}
            {player && ` · ${player.name}`}
          </div>
          <div style={{ fontWeight: 600 }}>{title}</div>
        </div>
        {n > 1 && (
          <button
            onClick={() => goToSeat((index + 1) % n, state)}
            aria-label="Next seat"
            style={{ padding: '8px 12px' }}
          >
            Next ›
          </button>
        )}
        <button onClick={onClose}>Done</button>
      </div>
      <div className="overlay-body">{body}</div>
    </div>
  );
}

/** Friends who are playing tonight and not yet seated, plus a way to add someone new. */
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
  const [showAll, setShowAll] = useState(false);
  const [name, setName] = useState('');
  const seatedRosterIds = new Set(seatedPlayers(state).map((p) => p.rosterId));
  const available = friends.filter((f) => !seatedRosterIds.has(f.id));
  const tonight = available.filter((f) => f.active);
  const others = available.filter((f) => !f.active);

  const addNew = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    const friend = addFriend(trimmed);
    onPick(friend.name, friend.id);
  };

  return (
    <>
      {tonight.length > 0 ? (
        <div className="chip-row">
          {tonight.map((f) => (
            <button
              key={f.id}
              className="chip"
              style={{ fontSize: '1.1rem', minHeight: 52, padding: '8px 18px' }}
              onClick={() => onPick(f.name, f.id)}
            >
              {f.name}
            </button>
          ))}
        </div>
      ) : (
        <p className="muted" style={{ margin: 0 }}>
          Everyone playing tonight is seated.
        </p>
      )}

      {others.length > 0 && (
        <>
          <button onClick={() => setShowAll((v) => !v)}>
            {showAll ? 'Hide others' : `Someone else from your list (${others.length})`}
          </button>
          {showAll && (
            <div className="chip-row">
              {others.map((f) => (
                <button
                  key={f.id}
                  className="chip"
                  onClick={() => {
                    setActive(f.id, true);
                    onPick(f.name, f.id);
                  }}
                >
                  {f.name}
                </button>
              ))}
            </div>
          )}
        </>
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

/** The next seat clockwise that's empty or still needs a character, or null if all are done. */
function nextUnfinishedSeat(state: GameState, from: number): number | null {
  const n = state.seats.length;
  for (let k = 1; k <= n; k++) {
    const i = (from + k) % n;
    const id = state.seats[i];
    if (!id || !state.players[id]?.characterId) return i;
  }
  return null;
}
