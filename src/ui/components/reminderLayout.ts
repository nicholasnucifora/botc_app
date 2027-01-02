import { getCharacter } from '../../data/characters';
import type { SeatReminder } from './SeatCircle';

export function markText(mark: SeatReminder) {
  return mark.label + ' (' + getCharacter(mark.characterId).name + ')';
}

export function splitMarks(marks: readonly SeatReminder[] = []) {
  const ribbon = marks.find((mark) => !mark.iconOnly);
  return {
    ribbon,
    poisoned: marks.some((m) => m.poison),
    tokens: marks.filter((mark) => mark !== ribbon),
  };
}

// Keep long radial stacks in Classic from running into the opposite seat.
// With three or more marks, keep the first one in the centre and the others on the rim.
export function radialMarks(marks: readonly SeatReminder[] = []) {
  return marks.length > 2 ? marks.slice(0, 1) : marks;
}

export function rimLayout(marks: readonly SeatReminder[], vote: boolean) {
  // Separate the poison warning from the next token, ribbon and dead vote.
  const order = marks[0]?.poison
    ? ['right-top', 'left', 'left-top', 'right']
    : ['right', 'left', 'right-top', 'left-top'];
  const corners = vote ? order.filter((corner) => corner !== 'right') : order;
  const count = marks.length > corners.length ? corners.length - 1 : marks.length;
  return { corners, visible: marks.slice(0, count), extra: marks.slice(count) };
}

// A 13+ player circle has a narrower ribbon. Keep the full text in the
// accessible name, the seat details and the Storyteller's picker list.
export function ribbonText(label: string, players: number) {
  if (label === 'Survives Execution') return players >= 13 ? 'DA' : 'Advocate';
  if (label === 'Song active') return 'Song';
  if (players >= 13) {
    if (label === '3 attacks') return '3 hits';
    if (label.startsWith('Drunk ')) return label.replace('Drunk ', 'D ');
    if (label === 'Shot ready') return 'Ready';
    if (label === 'Shot left') return 'Unused';
    if (label === 'Red herring') return 'Herring';
    if (label === 'Poisoned') return 'Poison';
  }
  return label;
}
