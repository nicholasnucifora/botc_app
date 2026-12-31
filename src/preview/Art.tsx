import { useId } from 'react';
import { homeScenes } from './sample';
export { Icon } from '../ui/components/LineIcon';
export { Drape } from '../ui/components/Drape';

type Dial = (typeof homeScenes)[number]['name'];

// Each mark has a silhouette big enough to read at the size of a title icon.
// Coordinates are on a 100-unit dial. Nothing spills outside the brass bezel.
function Drop({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="M0 0C0 11-11 17-11 26A11 11 0 0 0 11 26C11 17 1 11 0 0Z" />
      <path d="M-6 22Q-10 31-2 32Q-6 29-6 22" fill="#f39675" />
    </g>
  );
}

function Stain({ dial }: { dial: Dial }) {
  switch (dial) {
    case 'Raven':
      return <Drop x={50} y={48} scale={1.06} />;
    case 'Vespers':
      return (
        <>
          <path d="M8 26Q19 30 37 23L34 27Q23 33 22 41V50H18V42Q17 34 8 34Z" />
          <Drop x={20} y={38} scale={0.8} />
          <circle cx={32} cy={72} r={3} />
        </>
      );
    case 'Belfry':
      return (
        <>
          <path d="M49 47L72 24L81 21L78 31Q74 35 75 48L71 48Q71 36 64 41L50 54Z" />
          <Drop x={73} y={35} scale={1.05} />
          <circle cx={65} cy={77} r={3.4} />
        </>
      );
    case 'Rookery':
      return (
        <>
          <path d="M21 54Q35 64 40 57Q47 49 46 32Q52 58 58 55L69 50Q60 60 65 66L76 74Q65 70 60 77Q56 87 46 85Q34 85 34 74Q35 67 26 68Q36 65 21 54Z" />
          <circle cx="21" cy="72" r="4" />
          <circle cx="77" cy="45" r="3" />
        </>
      );
    case 'Ember':
      return (
        <>
          <path d="M22 95L42 73L36 75L54 60L49 61Q72 45 77 25L77 29L83 15L97 32L91 39L94 37L77 57L80 51L64 72L66 65L41 91L42 86L38 96Z" />
          <circle cx="77" cy="70" r="4" />
          <circle cx="31" cy="74" r="2.8" />
          <Drop x={61} y={62} scale={0.64} />
        </>
      );
    case 'Hourglass':
      return (
        <>
          <path d="M13 17L51 0L83 12Q68 13 69 21Q59 13 54 21L52 34L49 31Q46 15 38 18Q28 19 28 30Q19 20 13 27Z" />
          <Drop x={51} y={17} scale={0.74} />
        </>
      );
    case 'Vigil':
      return (
        <>
          <path d="M10 51Q26 45 48 48L48 53Q32 52 30 58Q28 53 24 54Q21 56 22 64L19 63Q19 56 10 55Z" />
          <Drop x={22} y={52} scale={0.75} />
          <Drop x={33} y={52} scale={0.47} />
        </>
      );
    case 'Rose':
      return (
        <g transform="rotate(-32 50 50)">
          <Drop x={50} y={36} scale={1.38} />
          <circle cx={71} cy={74} r={4} />
        </g>
      );
    case 'Eclipse':
      return (
        <>
          <path d="M75 3A44 44 0 0 1 52 80L24 92L63 98L96 79L100 30Z" />
          <path d="M18 46Q18 65 36 72Q28 72 26 77Q16 65 18 46" />
          <Drop x={50} y={45} scale={0.86} />
        </>
      );
  }
}

// Muted ivory, engraved quarter marks and black lance hands keep the family
// together. The steeper hands leave room for the different blood marks.
const hands: Record<Dial, readonly [number, number]> = {
  Raven: [-58, 57],
  Vespers: [-57, 36],
  Belfry: [-68, 45],
  Rookery: [-48, 19],
  Ember: [-90, 32],
  Hourglass: [-90, 76],
  Vigil: [-90, 28],
  Rose: [-34, 66],
  Eclipse: [-62, 10],
};
export function Brand({ layout }: { layout: number }) {
  const id = useId();
  const dial = homeScenes[layout]!.name;
  const [hour, minute] = hands[dial];
  const metal = 'url(#' + id + '-metal)';
  return (
    <svg className="timepiece" data-dial={dial} viewBox="0 0 100 100" aria-hidden="true">
      <defs>
        <linearGradient id={id + '-metal'} x2=".32" y2="1">
          <stop stopColor="#f0cf88" />
          <stop offset=".38" stopColor="#ad7f43" />
          <stop offset=".66" stopColor="#e4be77" />
          <stop offset="1" stopColor="#886033" />
        </linearGradient>
        <radialGradient id={id + '-ivory'} cx=".42" cy=".4" r=".61">
          <stop stopColor="#fff2d6" />
          <stop offset=".72" stopColor="#ecd6a9" />
          <stop offset="1" stopColor="#bc945e" />
        </radialGradient>
        <linearGradient id={id + '-wine'} x2=".24" y2="1">
          <stop stopColor="#620e20" />
          <stop offset=".65" stopColor="#9c1823" />
          <stop offset="1" stopColor="#6d0b1b" />
        </linearGradient>
        <clipPath id={id + '-rim'}>
          <circle cx="50" cy="50" r="44" />
        </clipPath>
      </defs>
      <circle cx="50" cy="50" r="48" fill={metal} stroke="#684425" strokeWidth="2" />
      <circle
        cx="50"
        cy="50"
        r="44"
        fill={'url(#' + id + '-ivory)'}
        stroke="#523521"
        strokeWidth="2"
      />
      <g clipPath={'url(#' + id + '-rim)'} fill={'url(#' + id + '-wine)'}>
        <Stain dial={dial} />
      </g>
      {Array.from({ length: 12 }, (_, i) => (
        <g key={i} transform={'rotate(' + i * 30 + ' 50 50)'}>
          {i % 3 === 0 ? (
            <path
              d="M50 8L53.5 14L50 20L46.5 14Z"
              fill={metal}
              stroke="#5a361e"
              strokeWidth="1.5"
            />
          ) : (
            <path d="M50 10V15" stroke="#775334" strokeWidth="2.25" />
          )}
        </g>
      ))}
      <g fill="#20171b" stroke="#f7e1af" strokeWidth=".8" strokeLinejoin="round">
        <path
          transform={'rotate(' + hour + ' 50 50)'}
          d="M46.6 52V35L43 29L50 14L57 29L53.4 35V52Z"
        />
        <path transform={'rotate(' + minute + ' 50 50)'} d="M47 52V29L45 25L50 9L55 25L53 29V52Z" />
      </g>
      <circle cx="50" cy="50" r="6.2" fill={metal} stroke="#301a11" strokeWidth="2.6" />
    </svg>
  );
}
