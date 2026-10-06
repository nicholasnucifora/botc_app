/**
 * The role wheel's physics. Position is measured in slots along the reel: slot k is centred on
 * the marker at position k, and there's a peg between slots at k + 0.5.
 *
 * The wheel is flicked with some speed and slows down from friction. The ticker is a flap that
 * the pegs have to push past: as a peg pushes into it the flap bends and pushes back harder and
 * harder, until the peg slips past its tip (tick!) and the flap springs the other way. If the
 * wheel hasn't enough speed left, the flap wins and pushes it back into the slot.
 *
 * The result is decided first: we try start speeds until the simulation, on its own, comes to
 * rest on the drawn character, then play that exact run. Nothing is faked at the end.
 */
export const WHEEL = {
  /** Steady slowing (slots/s²). */
  friction: 2.2,
  /** Extra slowing proportional to speed (1/s): fast spins lose speed quickly. */
  damping: 0.55,
  /** How hard a peg is to push past: the energy needed (slots²/s²). */
  hill: 1.1,
  /** How far either side of a peg the flap touches it (slots). */
  contact: 0.24,
  /** Simulation step (s). */
  dt: 1 / 240,
  /** After stopping, how long it takes to settle into the middle of its slot (ms). */
  settleMs: 280,
};

const STIFFNESS = (2 * WHEEL.hill) / (WHEEL.contact * WHEEL.contact);

/** Distance from the nearest peg to the ticker: positive while the peg is still coming. */
function pegOffset(position: number): number {
  return Math.round(position - 0.5) + 0.5 - position;
}

/** The flap's push on the wheel (slots/s²): against the motion going up a peg, with it after. */
export function flapForce(position: number): number {
  const s = pegOffset(position);
  if (Math.abs(s) >= WHEEL.contact) return 0;
  return -STIFFNESS * (WHEEL.contact - Math.abs(s)) * Math.sign(s);
}

/** How bent the flap is, from -1 to 1 (up while a peg pushes in from below, down after). */
export function flapBend(position: number): number {
  const s = pegOffset(position);
  if (Math.abs(s) >= WHEEL.contact) return 0;
  return (Math.sign(s) * (WHEEL.contact - Math.abs(s))) / WHEEL.contact;
}

/** Positions every `WHEEL.dt` seconds from a flick at `speed` (slots/s) until it stops. */
export function simulateWheel(speed: number): number[] {
  const { dt, friction, damping } = WHEEL;
  let position = 0;
  let velocity = speed;
  const positions = [position];
  for (let step = 0; step < 20 / dt; step++) {
    const flap = flapForce(position);
    if (velocity === 0) {
      // At rest: it stays put unless the flap pushes harder than friction holds.
      if (Math.abs(flap) <= friction) break;
      velocity = Math.sign(flap) * 1e-6;
    }
    const accel = flap - damping * velocity - Math.sign(velocity) * friction;
    const next = velocity + accel * dt;
    // Friction stops the wheel; it can't push it backwards.
    velocity = Math.sign(next) !== Math.sign(velocity) && Math.abs(flap) <= friction ? 0 : next;
    position += velocity * dt;
    positions.push(position);
  }
  return positions;
}

/** The slot the wheel ends up showing. */
export function slotAt(position: number): number {
  return Math.round(position);
}

/** Which peg has most recently passed the ticker (when this changes: tick). */
export function pegAt(position: number): number {
  return Math.floor(position + 0.5);
}

export interface WheelRun {
  /** The slot holding the drawn character. */
  target: number;
  /** The simulated positions, every WHEEL.dt seconds. */
  positions: number[];
}

/**
 * A run of the wheel that comes to rest on `target`. Among all the start speeds that do, it
 * favours the dramatic ones: those that rock back off the next peg, and those that only just
 * creep over the last one.
 */
export function planWheel(target: number, random: () => number = Math.random): WheelRun {
  const runs = landingRuns(target);
  if (runs.length === 0) {
    // Shouldn't happen; a plain stop on the target is better than nothing.
    return { target, positions: [0, target] };
  }
  const rockBack = runs.filter((r) => r.rocksBack);
  const creepOver = [...runs]
    .filter((r) => !r.rocksBack)
    .sort((a, b) => a.lastCrossingSpeed - b.lastCrossingSpeed)
    .slice(0, Math.max(1, Math.ceil(runs.length / 6)));
  const roll = random();
  const pool = roll < 0.4 && rockBack.length > 0 ? rockBack : roll < 0.75 ? creepOver : runs;
  return { target, positions: pool[Math.floor(random() * pool.length)]!.positions };
}

interface LandingRun {
  positions: number[];
  /** It went further, then the flap pushed it back. */
  rocksBack: boolean;
  /** How fast it went over the last peg before the target (slots/s). */
  lastCrossingSpeed: number;
}

/** Every start speed (in fine steps) whose run, by itself, comes to rest on `target`. */
function landingRuns(target: number): LandingRun[] {
  // Roughly where the target is reached, then a fine scan around it (landing isn't strictly
  // in order of speed, because of the rock-backs).
  let speed = 1;
  while (speed < 400 && slotAt(last(simulateWheel(speed))) < target - 1) speed += 0.5;
  const runs: LandingRun[] = [];
  for (let v = Math.max(0.5, speed - 1); v < speed + 3; v += 0.01) {
    const positions = simulateWheel(v);
    if (slotAt(last(positions)) !== target) continue;
    const peak = Math.max(...positions);
    const cross = positions.findIndex((p) => p > target - 0.5);
    const lastCrossingSpeed =
      cross > 0 ? (positions[cross]! - positions[cross - 1]!) / WHEEL.dt : Infinity;
    runs.push({ positions, rocksBack: peak > last(positions) + 0.05, lastCrossingSpeed });
  }
  return runs;
}

function last(positions: readonly number[]): number {
  return positions[positions.length - 1]!;
}

/** How long the whole thing takes, including settling into the slot (ms). */
export function wheelDuration(run: WheelRun): number {
  return (run.positions.length - 1) * WHEEL.dt * 1000 + WHEEL.settleMs;
}

/** The wheel's position `ms` after the flick. */
export function wheelAt(run: WheelRun, ms: number): number {
  const steps = run.positions.length - 1;
  const at = Math.max(0, ms) / (WHEEL.dt * 1000);
  if (at < steps) {
    const i = Math.floor(at);
    const f = at - i;
    return run.positions[i]! * (1 - f) + run.positions[i + 1]! * f;
  }
  // Settling into the middle of the slot, like a detent.
  const rest = run.positions[steps]!;
  const u = Math.min(1, (ms - steps * WHEEL.dt * 1000) / WHEEL.settleMs);
  return rest + (run.target - rest) * (1 - Math.pow(1 - u, 3));
}
