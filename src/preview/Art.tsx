export { Icon } from '../ui/components/LineIcon';
// Small masthead marks, independent of the artwork on the game in progress.
// Silhouettes cut out of the same ink as the title. The gaps stay open at phone size.
const bell = (
  <g>
    <path
      fill="currentColor"
      stroke="none"
      fillRule="evenodd"
      d="M4 27Q9 23 9 16C9 3 27 3 27 16Q27 23 32 27ZM12 22Q11 12 17 10Q14 14 14 22Z"
    />
    <path d="M4 29h28m-17 2q3 6 6 0" />
  </g>
);
const peal = (
  <g>
    <g transform="rotate(-18 18 18) translate(2 1) scale(.9)">
      {bell}
      <circle cx="18" cy="5" r="3" />
    </g>
    <path d="M7 8Q3 12 4 18M4 5Q-1 11 1 19M29 6Q33 9 32 14M32 3Q36 7 35 15" strokeWidth="1.6" />
  </g>
);

export { Drape } from '../ui/components/Drape';

export function Brand({ layout }: { layout: number }) {
  if (layout === 0)
    return (
      <svg
        width="34"
        height="34"
        viewBox="0 0 36 36"
        aria-hidden="true"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
        strokeLinecap="round"
        fill="none"
      >
        {peal}
      </svg>
    );
  const light = layout === 2;
  const gold = '#edc075';
  const ink = light ? '#37202a' : gold;
  return (
    <svg className="timepiece" width="40" height="40" viewBox="-40 -40 80 80" aria-hidden="true">
      <circle r="36" fill={light ? '#f1ce91' : '#1a1624'} stroke={gold} strokeWidth="3" />
      {layout === 3 && <circle r="32" stroke={gold} fill="none" />}
      {Array.from({ length: 12 }, (_, i) => (
        <path
          key={i}
          transform={'rotate(' + i * 30 + ')'}
          d={i % 3 ? 'M0 -30v4' : 'M0 -31v8'}
          stroke={ink}
          strokeWidth={i % 3 ? 2 : 4}
        />
      ))}
      <g transform={layout === 3 ? 'scale(-1 1)' : undefined}>
        <path
          d="M-16 -10L0 0 12 -19"
          stroke={ink}
          strokeWidth="4.4"
          strokeLinecap="round"
          fill="none"
        />
        <circle r="4" fill={ink} />
        <path
          d="M-18 -9Q-16 -7 -20 0C-26 10 -10 11 -14 1Q-16 -4 -14 -7Z"
          fill={light ? '#9f202a' : '#df5145'}
        />
        {layout === 2 && <circle cx="-17" cy="14" r="2.6" fill="#9f202a" />}
      </g>
    </svg>
  );
}
