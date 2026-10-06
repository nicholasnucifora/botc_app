import { useEffect, useRef, useState } from 'react';
import type { CharacterDef } from '../../../data/schema';
import { shuffle } from '../../../engine/setup/randomDeal';
import { CharacterToken } from '../../components/CharacterToken';

/** Token size and spacing on the reel, in pixels. */
const SIZE = 120;
const STEP = SIZE + 14;
/** Where the drawn character sits on the reel: this many tokens go past first. */
const LAND = 30;
const SPIN_MS = 3600;

/**
 * A reel of character tokens that scrolls past a marker, slows down and stops with the drawn
 * character in the middle, so it never "changes its mind" at the end. It shows every character
 * on the script, in play or not, so it gives nothing away about what's in the bag. The result is
 * decided before it starts. Mount a fresh one for each reveal.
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
  const [reel] = useState(() => buildReel(choices, target));
  const [phase, setPhase] = useState<'ready' | 'spinning' | 'landed'>('ready');
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);

  useEffect(() => {
    // A moment after mounting, so the strip is drawn at the start and the slide animates. A
    // timer rather than an animation frame: frames pause when the screen isn't being drawn.
    const timer = window.setTimeout(() => setPhase('spinning'), 60);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (phase === 'landed') {
      done.current();
      return;
    }
    if (phase !== 'spinning') return;
    // In case the transition-end event never comes (e.g. the tab was hidden).
    const timer = window.setTimeout(() => setPhase('landed'), SPIN_MS + 300);
    return () => window.clearTimeout(timer);
  }, [phase]);

  const centre = (index: number) => -(index * STEP + SIZE / 2);
  return (
    <div className="role-reel-wrap">
      <div className="role-reel" aria-hidden={phase !== 'landed'}>
        <div
          className="role-reel-strip"
          style={{
            transform: `translateX(${centre(phase === 'ready' ? 1 : LAND)}px)`,
            transition:
              phase === 'ready'
                ? 'none'
                : `transform ${SPIN_MS}ms cubic-bezier(0.08, 0.7, 0.12, 1)`,
          }}
          onTransitionEnd={(e) => e.target === e.currentTarget && setPhase('landed')}
        >
          {reel.map((c, i) => (
            <div
              key={i}
              className={`role-reel-item${phase === 'landed' && i === LAND ? ' landed' : ''}`}
            >
              <CharacterToken character={c} size={SIZE} />
            </div>
          ))}
        </div>
        <div className="role-reel-marker" />
      </div>
      <div className="player-name-big" aria-live="polite">
        {phase === 'landed' ? target.name : ' '}
      </div>
    </div>
  );
}

/** Random characters with the drawn one at LAND, never the same one twice in a row. */
function buildReel(choices: readonly CharacterDef[], target: CharacterDef): CharacterDef[] {
  const others = choices.filter((c) => c.id !== target.id);
  if (others.length === 0) return Array.from({ length: LAND + 3 }, () => target);
  const reel: CharacterDef[] = [];
  let pool: CharacterDef[] = [];
  while (reel.length < LAND + 3) {
    if (pool.length === 0) pool = shuffle(others);
    const next = pool.pop()!;
    if (reel[reel.length - 1]?.id === next.id && others.length > 1) continue;
    reel.push(next);
  }
  reel[LAND] = target;
  return reel;
}
