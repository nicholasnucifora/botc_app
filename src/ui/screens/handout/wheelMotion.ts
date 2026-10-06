/**
 * How the role wheel moves. Position is measured in slots: slot k is centred on the marker at
 * position k, and the pegs between slots pass the ticker at k + 0.5.
 *
 * It spins fast, slows down, and (most of the time) ends with a bit of drama at the ticker:
 * - tipsOver: stalls against the peg before the drawn character, strains, then just tips over.
 * - bouncesBack: nearly makes it past the drawn character, hits the next peg and rocks back.
 * - clean: simply slows to a stop.
 * Whichever happens, it always comes to rest exactly on the drawn character.
 */
export type WheelEnding = 'clean' | 'tipsOver' | 'bouncesBack';

export interface WheelPlan {
  /** The slot holding the drawn character. */
  target: number;
  ending: WheelEnding;
  spinMs: number;
  /** Pressing against the ticker before tipping over or rocking back. */
  strainMs: number;
  settleMs: number;
}

/** How close to a peg the wheel stalls, in slots. */
const STALL_GAP = 0.06;

export function planWheel(target: number, random: () => number = Math.random): WheelPlan {
  const roll = random();
  const ending: WheelEnding = roll < 0.2 ? 'clean' : roll < 0.6 ? 'tipsOver' : 'bouncesBack';
  return { target, ending, spinMs: 3400, strainMs: ending === 'clean' ? 0 : 420, settleMs: 520 };
}

export function wheelDuration(plan: WheelPlan): number {
  return plan.spinMs + (plan.ending === 'clean' ? 0 : plan.strainMs + plan.settleMs);
}

/** Where the spin itself stops: on the target, or just short of a peg either side of it. */
function stallPoint({ target, ending }: WheelPlan): number {
  if (ending === 'tipsOver') return target - 0.5 - STALL_GAP;
  if (ending === 'bouncesBack') return target + 0.5 - STALL_GAP;
  return target;
}

/** The wheel's position `ms` after it starts. */
export function wheelAt(plan: WheelPlan, ms: number): number {
  const stall = stallPoint(plan);
  if (ms <= plan.spinMs) {
    const u = Math.max(0, ms) / plan.spinMs;
    return stall * (1 - Math.pow(1 - u, 3.2));
  }
  if (plan.ending === 'clean') return plan.target;
  const after = ms - plan.spinMs;
  if (after <= plan.strainMs) {
    // Shivering against the ticker, never quite over the peg.
    const u = after / plan.strainMs;
    return stall + 0.018 * Math.sin(u * Math.PI * 4) * (1 - u);
  }
  const u = Math.min(1, (after - plan.strainMs) / plan.settleMs);
  return stall + (plan.target - stall) * easeOutBack(u);
}

/** Overshoots a little, then settles: a wheel dropping into its slot. */
function easeOutBack(u: number): number {
  const c = 1.6;
  return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2);
}

/** Which peg has most recently passed the ticker (changes = a tick). */
export function pegAt(position: number): number {
  return Math.floor(position + 0.5);
}
