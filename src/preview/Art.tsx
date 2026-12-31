import clocks from './clocks.webp';

export { Icon } from '../ui/components/LineIcon';
export { Drape } from '../ui/components/Drape';

export function Brand({ layout }: { layout: number }) {
  // The nine square dials run A–I across three rows.
  const x = layout % 3;
  const y = Math.floor(layout / 3);
  return (
    <svg className="timepiece" viewBox={`${x} ${y} 1 1`} overflow="hidden" aria-hidden="true">
      <image href={clocks} width="3" height="3" />
    </svg>
  );
}
