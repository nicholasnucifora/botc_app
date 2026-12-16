import { useState } from 'react';
import { useGameStore } from '../../../app/gameStore';
import { usePlayerPhotos } from '../../../app/friends';
import { useGameStorytellerName } from '../../../app/storyteller';
import type { MvpChoice } from '../../../engine/model/events';
import type { GameState } from '../../../engine/model/state';
import { participants } from '../../../engine/selectors/players';
import { Avatar } from '../../components/Avatar';
import { SeatCircle } from '../../components/SeatCircle';
import { Sheet } from '../../components/Sheet';

/** Both the end of a game and its review use the final circle, including Travellers who left. */
export function MvpAward({
  state,
  onChoose,
}: {
  state: GameState;
  onChoose: ((choice: MvpChoice) => void | Promise<void>) | null;
}) {
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const saveError = useGameStore((s) => (s.game?.id === state.id ? s.saveError : null));
  const players = participants(state);
  const photos = usePlayerPhotos(players);
  const storytellerName = useGameStorytellerName(state);
  const winner = state.mvpId ? state.players[state.mvpId] : null;

  const choose = async (playerId: string | null | undefined) => {
    setPicking(false);
    if (!onChoose || saving || state.mvpId === playerId) return;
    setSaving(true);
    setError('');
    try {
      await onChoose({
        type: 'MvpSet',
        playerId: playerId ?? null,
        ...(playerId === null && { declined: true as const }),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setSaving(false);
    }
  };
  if (!state.result || !players.length || (!onChoose && state.mvpId === undefined)) return null;
  const result = winner ? (
    <>
      <span className="award-star" aria-hidden="true">
        ★
      </span>
      <strong>MVP</strong>
      <Avatar
        name={winner.name}
        size={30}
        {...(photos[winner.id] && { photo: photos[winner.id] })}
      />
      <span className="rank-name">{winner.name}</span>
    </>
  ) : (
    <span className="muted">No MVP this game</span>
  );
  return (
    <>
      {state.mvpId === undefined ? (
        <div className="row mvp-options">
          <button className="award-button grow" disabled={saving} onClick={() => setPicking(true)}>
            <span className="award-star" aria-hidden="true">
              ★
            </span>
            <strong>Award MVP</strong>
          </button>
          <button disabled={saving} onClick={() => void choose(null)}>
            No MVP
          </button>
        </div>
      ) : onChoose ? (
        <button
          className={winner ? 'award-button' : 'award-button mvp-none'}
          disabled={saving}
          onClick={() => setPicking(true)}
        >
          {result}
          <span className="muted">Change</span>
        </button>
      ) : (
        <div className="mvp-result">{result}</div>
      )}
      {(error || saveError) && (
        <p role="alert" className="issue error">
          Couldn't save changes. {error || saveError}
        </p>
      )}
      {picking && onChoose && (
        <Sheet label="Choose MVP" tall onClose={() => setPicking(false)}>
          <div className="mvp-picker">
            <h2>Who was MVP?</h2>
            <SeatCircle
              seats={players.map((p, i) => ({
                key: p.id,
                name: p.name,
                seatNumber: i + 1,
                ...(photos[p.id] && { photo: photos[p.id] }),
                highlight: p.id === state.mvpId,
              }))}
              storytellerSlot={state.storytellerSlot}
              storytellerName={storytellerName}
              onSeatTap={(i) => void choose(players[i]!.id)}
            />
            {state.mvpId !== null && (
              <button onClick={() => void choose(null)}>No MVP this game</button>
            )}
            {state.mvpId !== undefined && (
              <button className="link-button" onClick={() => void choose(undefined)}>
                Decide later
              </button>
            )}
            <button onClick={() => setPicking(false)}>Cancel</button>
          </div>
        </Sheet>
      )}
    </>
  );
}
