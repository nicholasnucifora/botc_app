import clocks from './clocks.webp';

export { Icon } from '../ui/components/LineIcon';
export { Drape } from '../ui/components/Drape';

export function Brand({ layout }: { layout: number }) {
  // The sheet runs A–I across three rows. Each dial occupies the top square
  // of a 3 × 4 cell, with space for the drops below it on A–F.
  const x = (layout % 3) * 3;
  const y = Math.floor(layout / 3) * 4;
  return (
    <svg className="timepiece" viewBox={`${x} ${y} 3 4`} overflow="hidden" aria-hidden="true">
      <image href={clocks} width="9" height="12" />
    </svg>
  );
}
