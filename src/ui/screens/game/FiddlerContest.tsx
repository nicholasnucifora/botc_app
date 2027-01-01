import { useRedesign } from '../../redesign';
import { DesignSwitch } from '../../components/DesignSwitch';
import { hiddenIdentities } from '../../../engine/selectors/storyteller';
import { useEffect, useState } from 'react';
import { usePlayerPhotos } from '../../../app/friends';
import { useGameStore } from '../../../app/gameStore';
import { useNavigation } from '../../../app/navigation';
import {
  canPickFiddler,
  fiddlerPair,
  fiddlerPlayers,
  fiddlerResult,
} from '../../../engine/characters/storyteller/fiddler';
import { asSeenBy } from '../../../engine/selectors/life';
import { playerLabel } from '../../../engine/selectors/players';
import { Avatar } from '../../components/Avatar';
import { HoldButton } from '../../components/HoldButton';
import { useWakeLock } from '../../hooks/useWakeLock';
import { useGame } from '../../useGame';
import { TownSquare } from '../day/TownSquare';
import { PlayerMode } from '../night/PlayerMode';
import './fiddler.css';

function Contestant({ id }: { id: string }) {
  const { state } = useGame();
  const player = state.players[id]!;
  const photos = usePlayerPhotos([player]);
  return (
    <span className="fiddler-name">
      <Avatar size={32} name={player.name} {...(photos[id] && { photo: photos[id] })} />
      <strong>{playerLabel(state, id)}</strong>
    </span>
  );
}

/** Replace the entire normal game, even on reload. No alignment check until the handback hold. */
export function FiddlerContest() {
  const { state, dispatch } = useGame();
  const f = state.fiddler!;
  const undo = useGameStore((s) => s.undo);
  const setLocked = useNavigation((s) => s.setLocked);
  const [invalid, setInvalid] = useState(false);
  useWakeLock(true);
  useEffect(() => {
    setLocked(true);
    return () => setLocked(false);
  }, [setLocked]);

  if (!f.playerId)
    return (
      <PlayerMode
        title="Fiddler"
        message={hiddenIdentities(state) ? 'Choose a player' : 'Choose someone on the other team'}
        onStorytellerUnlock={undo}
        holdLabel="Storyteller: hold to cancel"
      >
        <div className="fiddler-pick">
          <TownSquare
            state={asSeenBy(state, f.demonId)}
            seat={(p) => ({ disabled: !canPickFiddler(state, p.id) })}
            onPlayerTap={(id) => {
              if (canPickFiddler(state, id)) dispatch({ type: 'FiddlerPicked', playerId: id });
            }}
          />
          <p className="muted">Tap a player, living or dead.</p>
        </div>
      </PlayerMode>
    );
  if (f.hands) return <FiddlerVote />;
  if (invalid)
    return (
      <PlayerMode
        title="Storyteller only"
        message="Choose again"
        footer={
          <button
            onClick={() => {
              setInvalid(false);
              undo();
            }}
          >
            Back to the circle
          </button>
        }
      >
        <p>
          These players are on the same team. Keep their teams private and ask for a different
          choice.
        </p>
      </PlayerMode>
    );
  return (
    <PlayerMode
      title="Fiddler"
      message="Hand back to the Storyteller"
      footer={<button onClick={undo}>Change choice</button>}
      onStorytellerUnlock={() => {
        if (fiddlerPair(state)) dispatch({ type: 'FiddlerRevealed' });
        else setInvalid(true);
      }}
    >
      <Contestant id={f.playerId} />
    </PlayerMode>
  );
}

function Discussion() {
  const at = useGameStore(
    (s) => s.game?.events.find((e) => e.event.type === 'FiddlerRevealed')?.at,
  );
  const [now, setNow] = useState(Date.now);
  const seconds = Math.max(
    0,
    Math.min(120, Math.ceil((Date.parse(at ?? '') + 120000 - now) / 1000)),
  );
  const running = seconds > 0;
  useEffect(() => {
    if (!running) return;
    const interval = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(interval);
  }, [running]);
  return (
    <div className="card">
      {running ? (
        <>
          <div className="fiddler-clock" role="timer">
            {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
          </div>
          Give both players a minute or two to make their case.
        </>
      ) : (
        <strong>Time to vote</strong>
      )}
    </div>
  );
}

function FiddlerVote() {
  const modern = useRedesign();
  const { state, dispatch } = useGame();
  const undo = useGameStore((s) => s.undo);
  const hands = state.fiddler!.hands!;
  const pair = fiddlerPair(state)!;
  const counted = hands.some((n) => n !== null);
  const [counting, setCounting] = useState(counted);
  const [edit, setEdit] = useState<0 | 1 | null>(null);
  const current = edit ?? (hands[0] === null ? 0 : hands[1] === null ? 1 : null);
  const result = fiddlerResult(state);
  return (
    <main className={modern ? 'screen redesigned fiddler-contest' : 'screen fiddler-contest'}>
      <header className="screen-header">
        <h1>Fiddler contest</h1>
        {counted && (
          <button
            className="chip"
            onClick={() => {
              setEdit(null);
              undo();
            }}
          >
            Undo count
          </button>
        )}
        <DesignSwitch />
      </header>
      {!counting && (
        <div>Wake everyone. Announce just these two names. All abilities have stopped.</div>
      )}
      <div className="fiddler-pair">
        {pair.map((p, i) =>
          counting ? (
            <button
              key={p.id}
              className="card"
              aria-pressed={current === i}
              onClick={() => setEdit(i === 0 ? 0 : 1)}
            >
              <Contestant id={p.id} />
              <span className="fiddler-count">{hands[i] ?? '–'}</span>
            </button>
          ) : (
            <div key={p.id} className="card">
              <Contestant id={p.id} />
            </div>
          ),
        )}
      </div>
      {!counting && <Discussion />}
      <div className="muted">
        Count hands separately. Everyone can vote, even Travellers and the dead with spent tokens.
        Contestants can vote for themselves. This tally allows votes for both. The higher count wins
        for that team. <strong>Evil wins a tie.</strong>
      </div>
      {!counting ? (
        <button className="primary" onClick={() => setCounting(true)}>
          Count hands
        </button>
      ) : current !== null ? (
        <>
          <strong>How many hands for {playerLabel(state, pair[current].id)}?</strong>
          <div className="fiddler-numbers">
            {Array.from({ length: fiddlerPlayers(state).length + 1 }, (_, n) => (
              <button
                key={n}
                onClick={() => {
                  dispatch({ type: 'FiddlerCounted', index: current, hands: n });
                  setEdit(null);
                }}
              >
                {n}
              </button>
            ))}
          </div>
        </>
      ) : (
        result && (
          <>
            {modern && (
              <strong className={'outcome ' + result.winner} role="status">
                {hands[0] === hands[1]
                  ? 'Tie'
                  : playerLabel(state, pair[hands[0]! > hands[1]! ? 0 : 1].id) + ' wins'}{' '}
                · {result.winner === 'evil' ? 'Evil' : 'Good'} wins
              </strong>
            )}
            <div>Tap a name to correct its count.</div>
            <HoldButton
              className="go"
              label="Hold to end the game"
              onComplete={() => dispatch({ type: 'GameEnded', ...result })}
            />
          </>
        )
      )}
      {!counted && (
        <HoldButton
          className="fiddler-correction"
          label="Hold to revisit the secret choice"
          onComplete={undo}
        />
      )}
    </main>
  );
}
