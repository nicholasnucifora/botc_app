import { useEffect, useRef, useState } from 'react';
import { tick } from '../../../app/alerts';
import type { CharacterDef } from '../../../data/schema';
import { shuffle } from '../../../engine/setup/randomDeal';
import { CharacterToken } from '../../components/CharacterToken';
import { flapBend, pegAt, planWheel, wheelAt, wheelDuration } from './wheelMotion';

/** Height of one slot on the wheel, in pixels. */
const SLOT = 132;
/** The drawn character's slot: this many go past first. */
const TARGET = 40;

/**
 * A vertical prize wheel: character tokens roll up past a marker, and each peg has to push past
 * the ticker flap (tick, tick, tick...). It's a real physics run (see wheelMotion.ts) chosen so
 * that it comes to rest on the drawn character: it might just creep over the last peg, or not
 * quite make the next one and get pushed back. It shows every character on the script, in play
 * or not, so it gives nothing away. Mount a fresh one for each reveal.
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
  const [plan] = useState(() => planWheel(TARGET));
  const [landed, setLanded] = useState(false);
  const strip = useRef<HTMLDivElement>(null);
  const flapper = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);

  useEffect(() => {
    // Drawn straight to the DOM each frame (no re-render), so it stays smooth on a phone.
    const draw = (position: number) => {
      if (strip.current) {
        strip.current.style.transform = `translateY(${-(position * SLOT + SLOT / 2)}px)`;
      }
      if (flapper.current) {
        // Bent up by a peg pushing in from below, flicked the other way once it's past.
        flapper.current.style.transform = `translateY(-50%) rotate(${34 * flapBend(position)}deg)`;
      }
    };
    const total = wheelDuration(plan);
    const start = performance.now();
    let peg = pegAt(0);
    let frame = 0;
    const finish = () => {
      cancelAnimationFrame(frame);
      draw(plan.target);
      setLanded(true);
    };
    const step = (now: number) => {
      const elapsed = now - start;
      const position = wheelAt(plan, elapsed);
      draw(position);
      const nextPeg = pegAt(position);
      if (nextPeg !== peg) {
        peg = nextPeg;
        tick();
      }
      if (elapsed >= total) finish();
      else frame = requestAnimationFrame(step);
    };
    draw(0);
    frame = requestAnimationFrame(step);
    // If frames stop (the screen isn't being drawn), it still lands.
    const fallback = window.setTimeout(finish, total + 600);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(fallback);
    };
  }, [plan]);

  useEffect(() => {
    if (landed) done.current();
  }, [landed]);

  return (
    <div className="wheel-wrap">
      <div className={`wheel${landed ? ' landed' : ''}`} aria-hidden={!landed}>
        <div className="wheel-strip" ref={strip}>
          {reel.map((c, i) => (
            <div key={i} className={`wheel-slot${landed && i === TARGET ? ' landed' : ''}`}>
              <CharacterToken character={c} size={112} />
            </div>
          ))}
        </div>
        <div className="wheel-marker" />
        <div className="wheel-flapper" ref={flapper} />
      </div>
      <div className="player-name-big" aria-live="polite">
        {landed ? target.name : ' '}
      </div>
    </div>
  );
}

/** Random characters with the drawn one at TARGET, never the same one twice in a row. */
function buildReel(choices: readonly CharacterDef[], target: CharacterDef): CharacterDef[] {
  const others = choices.filter((c) => c.id !== target.id);
  const length = TARGET + 3;
  if (others.length === 0) return Array.from({ length }, () => target);
  const reel: CharacterDef[] = [];
  let pool: CharacterDef[] = [];
  while (reel.length < length) {
    if (pool.length === 0) pool = shuffle(others);
    const next = pool.pop()!;
    if (reel[reel.length - 1]?.id === next.id && others.length > 1) continue;
    reel.push(next);
  }
  reel[TARGET] = target;
  return reel;
}
