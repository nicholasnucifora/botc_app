import { useState } from 'react';
import { getCharacter, TRAVELLERS } from '../../../data/characters';
import type { CharacterDef, Team } from '../../../data/schema';
import type { GameEvent } from '../../../engine/model/events';
import type { Alignment } from '../../../engine/model/types';
import { playerLabel, seatedPlayers } from '../../../engine/selectors/players';
import { CharacterRow } from '../../components/CharacterRow';
import { useSetup } from './useSetup';

const SCRIPT_TEAMS: ReadonlyArray<[Team, string]> = [
  ['townsfolk', 'Townsfolk'],
  ['outsider', 'Outsiders'],
  ['minion', 'Minions'],
  ['demon', 'Demon'],
];

type Stage =
  | { kind: 'choose' }
  /** Confirm taking a character away from the player who has it. */
  | { kind: 'move'; character: CharacterDef; fromId: string }
  /** Pick the Townsfolk the Drunk believes they are. */
  | { kind: 'drunk'; pending: GameEvent[] }
  | { kind: 'traveller'; character: CharacterDef; pending: GameEvent[] };

/** Full-screen picker for one seat's character, including the Drunk and Traveller follow-ups. */
export function CharacterPicker({ playerId, onClose }: { playerId: string; onClose: () => void }) {
  const { state, script, dispatch } = useSetup();
  const [stage, setStage] = useState<Stage>({ kind: 'choose' });
  const [showTravellers, setShowTravellers] = useState(false);
  const player = state.players[playerId];
  if (!player) return null;
  const players = seatedPlayers(state);
  const holderOf = (id: string) => players.find((p) => p.characterId === id && p.id !== playerId);

  const finish = (...events: GameEvent[]) => {
    dispatch(...events);
    onClose();
  };

  /** Assign, after any follow-up questions the character needs. */
  const proceed = (character: CharacterDef, pending: GameEvent[]) => {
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

  const noteFor = (character: CharacterDef) => {
    const holder = holderOf(character.id);
    if (holder) return `${playerLabel(state, holder.id)} has this`;
    const drunk = players.find(
      (p) => p.characterId === 'drunk' && p.believedCharacterId === character.id,
    );
    if (drunk) return `The Drunk, ${playerLabel(state, drunk.id)}, thinks they're this`;
    return undefined;
  };

  let title = 'Choose a character';
  let body;

  if (stage.kind === 'move') {
    title = 'Move character?';
    body = (
      <>
        <p className="card" style={{ margin: 0 }}>
          {playerLabel(state, stage.fromId)} already has the {stage.character.name}. Give it to{' '}
          {player.name} instead? {state.players[stage.fromId]?.name} will have no character.
        </p>
        <button
          className="primary"
          onClick={() =>
            proceed(stage.character, [{ type: 'CharacterCleared', playerId: stage.fromId }])
          }
        >
          Move to {player.name}
        </button>
        <button onClick={() => setStage({ kind: 'choose' })}>Cancel</button>
      </>
    );
  } else if (stage.kind === 'drunk') {
    title = `Which Townsfolk does ${player.name} think they are?`;
    const options = script.characterIds
      .map(getCharacter)
      .filter((c) => c.team === 'townsfolk' && !holderOf(c.id))
      .filter((c) => !players.some((p) => p.id !== playerId && p.believedCharacterId === c.id));
    body = (
      <>
        <p className="muted" style={{ margin: 0 }}>
          Only Townsfolk that aren't in play are listed. Wake {player.name} as this character.
        </p>
        <div className="list">
          {options.map((c) => (
            <CharacterRow
              key={c.id}
              character={c}
              selected={player.believedCharacterId === c.id}
              onClick={() =>
                finish(...stage.pending, {
                  type: 'DrunkCharacterChosen',
                  playerId,
                  believedCharacterId: c.id,
                })
              }
            />
          ))}
        </div>
      </>
    );
  } else if (stage.kind === 'traveller') {
    title = `Is ${player.name} a good or evil ${stage.character.name}?`;
    const pick = (alignment: Alignment) =>
      finish(...stage.pending, { type: 'TravellerAlignmentSet', playerId, alignment });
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
    const current = player.characterId ? getCharacter(player.characterId) : undefined;
    // Trouble Brewing's own Travellers first, then the rest alphabetically.
    const travellers = [...TRAVELLERS].sort(
      (a, b) =>
        Number(b.edition === 'tb') - Number(a.edition === 'tb') || a.name.localeCompare(b.name),
    );
    body = (
      <>
        {current && (
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div>
              Currently: <strong>{current.name}</strong>
              {current.id === 'drunk' && player.believedCharacterId && (
                <> (thinks they're the {getCharacter(player.believedCharacterId).name})</>
              )}
              {current.team === 'traveller' && player.travellerAlignment && (
                <> ({player.travellerAlignment})</>
              )}
            </div>
            <div className="row">
              {current.id === 'drunk' && (
                <button className="grow" onClick={() => setStage({ kind: 'drunk', pending: [] })}>
                  Change believed Townsfolk
                </button>
              )}
              {current.team === 'traveller' && (
                <button
                  className="grow"
                  onClick={() => setStage({ kind: 'traveller', character: current, pending: [] })}
                >
                  Change alignment
                </button>
              )}
              <button
                className="grow danger-text"
                onClick={() => finish({ type: 'CharacterCleared', playerId })}
              >
                Clear
              </button>
            </div>
          </div>
        )}

        {SCRIPT_TEAMS.map(([team, heading]) => (
          <section key={team}>
            <h2 className="section-title">{heading}</h2>
            <div className="list">
              {script.characterIds
                .map(getCharacter)
                .filter((c) => c.team === team)
                .map((c) => (
                  <CharacterRow
                    key={c.id}
                    character={c}
                    note={noteFor(c)}
                    selected={player.characterId === c.id}
                    onClick={() => choose(c)}
                  />
                ))}
            </div>
          </section>
        ))}

        <section>
          <button style={{ width: '100%' }} onClick={() => setShowTravellers((v) => !v)}>
            {showTravellers ? 'Hide Travellers' : `Show Travellers (${travellers.length})`}
          </button>
          {showTravellers && (
            <div className="list" style={{ marginTop: 8 }}>
              {travellers.map((c) => (
                <CharacterRow
                  key={c.id}
                  character={c}
                  note={noteFor(c) ?? (c.edition === 'tb' ? undefined : 'From another edition')}
                  selected={player.characterId === c.id}
                  onClick={() => choose(c)}
                />
              ))}
            </div>
          )}
        </section>
      </>
    );
  }

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label={title}>
      <div className="overlay-header">
        <div className="grow">
          <div className="muted" style={{ fontSize: '0.85rem' }}>
            {playerLabel(state, playerId)}
          </div>
          <div style={{ fontWeight: 600 }}>{title}</div>
        </div>
        <button className="icon-button" onClick={onClose} aria-label="Close">
          ✕
        </button>
      </div>
      <div className="overlay-body">{body}</div>
    </div>
  );
}
