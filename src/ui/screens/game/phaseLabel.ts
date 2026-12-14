import type { Phase } from '../../../engine/model/state';

/** "Night 2", "Day 1". */
export function phaseLabel(phase: Phase): string {
  if (phase.kind === 'setup') return 'Setup';
  return phase.kind === 'night' ? `Night ${phase.night}` : `Day ${phase.day}`;
}
