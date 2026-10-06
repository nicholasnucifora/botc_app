import { useEffect, useRef, useState } from 'react';
import type { CharacterDef } from '../../../data/schema';
import { shuffle } from '../../../engine/setup/randomDeal';
import { CharacterToken } from '../../components/CharacterToken';

/** How many tokens flash past before landing. */
const TICKS = 26;

/**
 * Spins through characters and lands on the one being handed out. It spins through every
 * character on the script, in or out of play, so it gives nothing away about what's in the bag.
 * The result is decided before it starts. Mount a fresh one for each reveal.
 */
export function RoleSpinner({
  choices,
  target,
  onDone,
}: {
  choices: readonly CharacterDef[];
  target: CharacterDef;
  onDone: () => void;
}) {
  const [order] = useState(() => shuffle(choices.filter((c) => c.id !== target.id)));
  // The Storyteller chose "Spin" in the app, so it spins even if the phone reduces motion
  // ("Instant" is the no-animation option).
  const [tick, setTick] = useState(order.length === 0 ? TICKS : 0);
  const landed = tick >= TICKS;
  const shown = landed ? target : order[tick % order.length]!;
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);

  useEffect(() => {
    if (landed) {
      done.current();
      return;
    }
    // Quick at first, slowing right down before it lands.
    const delay = 45 + Math.pow(tick / TICKS, 2.4) * 340;
    const timer = window.setTimeout(() => setTick((t) => t + 1), delay);
    return () => window.clearTimeout(timer);
  }, [tick, landed]);

  return (
    <div className={`role-spinner${landed ? ' landed' : ''}`} aria-live="polite">
      <CharacterToken character={shown} size={170} />
      <div className="player-name-big">{shown.name}</div>
    </div>
  );
}
