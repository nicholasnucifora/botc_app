import { useState, type FormEvent } from 'react';
import { useFriends } from '../../../app/friends';
import { newId } from '../../../app/ids';
import { getCharacter, TRAVELLERS } from '../../../data/characters';
import type { CharacterDef } from '../../../data/schema';
import type { GameEvent } from '../../../engine/model/events';
import type { GameState, PlayerState } from '../../../engine/model/state';
import type { Alignment } from '../../../engine/model/types';
import { seatedPlayers } from '../../../engine/selectors/players';
import { CharacterGrid, type CharacterChoice } from '../../components/CharacterGrid';
import { useSetup } from './useSetup';

type Stage =
  | { kind: 'character' }
  /** Pick who sits here (an empty seat), or who replaces the current person. */
  | { kind: 'who' }
  /** Pick the Townsfolk the Drunk believes they are. */
  | { kind: 'drunk'; pending: GameEvent[] }
  | { kind: 'traveller'; character: CharacterDef; pending: GameEvent[] };

/**
 * One seat's details: pick a role that wasn't dealt (taking one someone else has swaps the
 * two), set the Drunk's believed Townsfolk or a Traveller's alignment, or change who sits here.
 */
export function SeatSheet({ startIndex, onClose }: { startIndex: number; onClose: () => void }) {
  const { state, script, dispatch } = useSetup();
  const index = startIndex;
  const playerId = state.seats[index] ?? null;
  const player = playerId ? state.players[playerId] : undefined;
  const [stage, setStage] = useState<Stage>(player ? { kind: 'character' } : { kind: 'who' });
  const [showTravellers, setShowTravellers] = useState(false);
  const players = seatedPlayers(state);

  const finish = (...events: GameEvent[]) => {
    dispatch(...events);
    onClose();
  };

  const holderOf = (id: string) => players.find((p) => p.characterId === id && p.id !== playerId);

  const choose = (character: CharacterDef) => {
    if (!playerId) return;
    const holder = holderOf(character.id);
    if (holder) {
      finish({ type: 'CharactersSwapped', playerIds: [playerId, holder.id] });
      return;
    }
    const assign: GameEvent = { type: 'CharacterAssigned', playerId, characterId: character.id };
    if (character.id === 'drunk') setStage({ kind: 'drunk', pending: [assign] });
    else if (character.team === 'traveller') {
      setStage({ kind: 'traveller', character, pending: [assign] });
    } else finish(assign);
  };

  /** Seat someone here: a new person in an empty seat, or replacing who's here (keeping the role). */
  const seatPerson = (name: string, rosterId: string | null) => {
    const newPlayerId = newId();
    const events: GameEvent[] = [];
    if (player) events.push({ type: 'PlayerUnseated', playerId: player.id });
    events.push({ type: 'PlayerSat', playerId: newPlayerId, name, rosterId, seatIndex: index });
    if (player) events.push(...roleEvents(player, newPlayerId));
    dispatch(...events);
    setStage({ kind: 'character' });
    if (player) onClose();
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
    title = player ? `Who replaces ${player.name}?` : 'Who sits here?';
    body = (
      <>
        {player && (
          <p className="muted" style={{ margin: 0 }}>
            They take over this seat and its token.
          </p>
        )}
        <WhoSitsHere state={state} onPick={seatPerson} />
        {player && <button onClick={() => setStage({ kind: 'character' })}>Cancel</button>}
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
    title = player ? `${player.name}'s role` : 'Role';
    const current = player?.characterId ? getCharacter(player.characterId) : undefined;
    // Trouble Brewing's own Travellers first, then the rest alphabetically.
    const travellers = [...TRAVELLERS].sort(
      (a, b) =>
        Number(b.edition === 'tb') - Number(a.edition === 'tb') || a.name.localeCompare(b.name),
    );
    body = (
      <>
        <div className="chip-row">
          {current?.id === 'drunk' && (
            <button className="chip" onClick={() => setStage({ kind: 'drunk', pending: [] })}>
              Drunk thinks they're…
            </button>
          )}
          {current?.team === 'traveller' && (
            <button
              className="chip"
              onClick={() => setStage({ kind: 'traveller', character: current, pending: [] })}
            >
              Good or evil
            </button>
          )}
          <button className="chip" onClick={() => setStage({ kind: 'who' })}>
            Replace person
          </button>
          {playerId && (
            <button
              className="chip danger-text"
              onClick={() => finish({ type: 'PlayerRemoved', playerId })}
            >
              Remove from game
            </button>
          )}
        </div>
        <p className="muted" style={{ margin: 0, fontSize: '0.85rem' }}>
          Picking a role someone else has swaps your two roles.
        </p>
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

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label={title}>
      <div className="overlay-header">
        <div className="grow">
          <div className="muted" style={{ fontSize: '0.85rem' }}>
            Seat {index + 1}
            {player && ` · ${player.name}`}
          </div>
          <div style={{ fontWeight: 600 }}>{title}</div>
        </div>
        <button onClick={onClose}>Done</button>
      </div>
      <div className="overlay-body">{body}</div>
    </div>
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
  const [name, setName] = useState('');
  const seatedRosterIds = new Set(seatedPlayers(state).map((p) => p.rosterId));
  const available = friends.filter((f) => !seatedRosterIds.has(f.id));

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
