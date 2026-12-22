import { useEffect, useState } from 'react';
import { currentHostId } from '../../../app/hostSession';
import { useNavigation } from '../../../app/navigation';
import { useGameStore } from '../../../app/gameStore';
import type { TorDeath } from '../../../engine/characters/storyteller/tor';
import { useGame } from '../../useGame';
import { CharacterReveal, PlayerName } from '../night/PlayerCards';
import { PlayerMode } from '../night/PlayerMode';
import { HoldButton } from '../../components/HoldButton';

/** No identity on the table or after a reload. Reveal just this death to its recipient. */
export function TorReveal({ death }: { death: TorDeath }) {
  const { state, dispatch } = useGame();
  // A reload with the phone in the player's hands must never reopen Undo or the next visit.
  const key = JSON.stringify([
    'botc.torReveal',
    currentHostId(),
    state.id,
    state.deaths.indexOf(death),
  ]);
  const [view, setView] = useState<'brief' | 'show' | 'locked'>(() => {
    try {
      return sessionStorage.getItem(key) ? 'locked' : 'brief';
    } catch {
      return 'brief';
    }
  });
  const handoff = (show: boolean) => {
    try {
      if (show) sessionStorage.setItem(key, '1');
      else sessionStorage.removeItem(key);
    } catch {
      /* No storage on this device. */
    }
    setView(show ? 'show' : 'brief');
  };
  const setLocked = useNavigation((s) => s.setLocked);
  const undo = useGameStore((s) => s.undo);
  useEffect(() => {
    setLocked(true);
    return () => setLocked(false);
  }, [setLocked]);
  const { playerId, tor } = death;
  const player = state.players[playerId];
  const told = () => {
    handoff(false);
    dispatch({ type: 'TorDeathShown', playerId });
  };
  if (view === 'locked')
    return (
      <PlayerMode
        message="Hand back to the Storyteller"
        onStorytellerUnlock={() => handoff(false)}
      />
    );
  if (view === 'show')
    return (
      <PlayerMode onStorytellerUnlock={told}>
        <CharacterReveal
          caption="You are"
          characterId={tor.characterId}
          alignment={tor.alignment}
        />
      </PlayerMode>
    );
  return (
    <main className="screen">
      <h1>Tor · Private reveal</h1>
      <section className="card angel-stack">
        <PlayerName player={player} />
        <p>
          {death.phase.kind === 'night' ? 'Wake this player alone.' : 'Take this player aside.'}{' '}
          Show them their true character and team, even if drunk or poisoned.
        </p>
        <HoldButton label="Hold to show privately" onComplete={() => handoff(true)} />
      </section>
      <button onClick={told}>I told them privately</button>
      <button onClick={undo}>Undo</button>
    </main>
  );
}
