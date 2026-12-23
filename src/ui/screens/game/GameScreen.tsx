import { immediateTorDeath } from '../../../engine/characters/storyteller/tor';
import { TorReveal } from './TorReveal';
import { useEffect, useState } from 'react';
import { useGameStore } from '../../../app/gameStore';
import { useNavigation } from '../../../app/navigation';
import { NotOpened } from './NotOpened';
import { DayScreen } from '../day/DayScreen';
import { NightRunner } from '../night/NightRunner';
import { GameOverScreen } from './GameOverScreen';
import { pendingHindu } from '../../../engine/characters/storyteller/hindu';
import { movedPoison } from '../../../engine/characters/snv/poison';
import { VigormortisPoison } from './VigormortisPoison';
import { HinduReturn } from './HinduReturn';
import { FiddlerContest } from './FiddlerContest';

/** A game in progress: loads it (e.g. after a reload) and shows the night, the day, or the result. */
export function GameScreen({ gameId }: { gameId: string }) {
  const loadedId = useGameStore((s) => s.state?.id);
  const phase = useGameStore((s) => s.state?.phase);
  const ended = useGameStore((s) => Boolean(s.state?.result));
  const torDeath = useGameStore((s) => s.state && immediateTorDeath(s.state));
  const hindu = useGameStore((s) => s.state && pendingHindu(s.state));
  const poisonId = useGameStore((s) => s.state && movedPoison(s.state)?.r.id);
  const contest = useGameStore((s) => Boolean(s.state?.fiddler));
  const open = useGameStore((s) => s.open);
  const { reset, replace } = useNavigation();
  const [missing, setMissing] = useState<'missing' | 'unreadable' | null>(null);

  useEffect(() => {
    if (loadedId === gameId) return;
    let cancelled = false;
    void open(gameId).then((result) => {
      if (!cancelled && result !== 'opened') setMissing(result);
    });
    return () => {
      cancelled = true;
    };
  }, [gameId, loadedId, open]);

  // Undoing the start of night 1 goes back to setup.
  useEffect(() => {
    if (loadedId === gameId && phase?.kind === 'setup') {
      replace({ name: 'setup', gameId, step: 'review' });
    }
  }, [loadedId, gameId, phase, replace]);

  if (missing) return <NotOpened why={missing} onHome={() => reset({ name: 'home' })} />;
  if (loadedId !== gameId || !phase || phase.kind === 'setup') {
    return (
      <main className="screen">
        <p className="muted">Loading…</p>
      </main>
    );
  }
  if (ended) return <GameOverScreen />;
  if (torDeath) return <TorReveal key={gameId + '-' + torDeath.playerId} death={torDeath} />;
  if (hindu) return <HinduReturn key={gameId + '-' + hindu.hindu.number} death={hindu} />;
  if (contest) return <FiddlerContest key={gameId} />;
  if (poisonId) return <VigormortisPoison key={poisonId} />;
  if (phase.kind === 'night') return <NightRunner gameId={gameId} night={phase.night} />;
  return <DayScreen day={phase.day} />;
}
