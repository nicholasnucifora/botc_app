import { useId } from 'react';
import faces from './clocks.webp';
import type { HomeDesign } from './homeDesign';
export { Icon } from '../ui/components/LineIcon';
export { Drape } from '../ui/components/Drape';

// The original sheet has centres 192 px apart across and 256 px apart down.
// Frame only the red faces, stopping inside the rim above every trailing mark.
const centres = {
  Quarters: [96, 96],
  Hours: [288, 96],
  Compass: [480, 96],
  Blocks: [96, 352],
  Double: [288, 352],
  Chime: [480, 352],
} as const;

export function Brand({ dial }: { dial: HomeDesign['clock'] }) {
  const id = useId();
  const gothic = dial === 'Gothic';
  const centre = gothic || dial === 'Garnet' ? null : centres[dial];
  const brass = 'url(#' + id + '-brass)';
  return (
    <svg className="timepiece" data-dial={dial} viewBox="0 0 100 100" aria-hidden="true">
      <defs>
        <linearGradient id={id + '-brass'} x2=".35" y2="1">
          <stop stopColor="#ffe5ae" />
          <stop offset=".4" stopColor="#c58e48" />
          <stop offset=".75" stopColor="#edca84" />
          <stop offset="1" stopColor="#a87140" />
        </linearGradient>
        <radialGradient id={id + '-red'} cx=".3" cy=".18" r=".88">
          <stop stopColor={gothic ? '#851a32' : '#ad2735'} />
          <stop offset=".7" stopColor={gothic ? '#390a21' : '#640d1c'} />
          <stop offset="1" stopColor="#260919" />
        </radialGradient>
        <clipPath id={id + '-face'}>
          <circle cx="50" cy="50" r="46" />
        </clipPath>
      </defs>
      <circle cx="50" cy="50" r="49" fill={brass} stroke="#41222a" strokeWidth="1.5" />
      {centre ? (
        <g clipPath={'url(#' + id + '-face)'}>
          <image
            href={faces}
            width="576"
            height="768"
            transform={`translate(50 50) scale(.55) translate(${-centre[0]} ${-centre[1]})`}
          />
        </g>
      ) : (
        <>
          <circle cx="50" cy="50" r="46" fill={'url(#' + id + '-red)'} />
          {gothic && <circle cx="50" cy="50" r="40" fill="none" stroke={brass} strokeWidth="1.4" />}
          {Array.from({ length: 12 }, (_, i) => (
            <g key={i} transform={'rotate(' + i * 30 + ' 50 50)'} fill={brass}>
              {i % 3 === 0 ? (
                <path d={gothic ? 'M50 6L55 13L50 23L45 13Z' : 'M47 9H53V21H47Z'} />
              ) : (
                <circle cx="50" cy={gothic ? 16 : 13} r={gothic ? 1.9 : 2.7} />
              )}
            </g>
          ))}
          <g fill="#fff0d0" stroke="#321018" strokeWidth="1.2" strokeLinejoin="round">
            <path
              transform={'rotate(' + (gothic ? -92 : -57) + ' 50 50)'}
              d="M46 52V36L42 31L50 15L58 31L54 36V52Z"
            />
            <path
              transform={'rotate(' + (gothic ? 34 : 45) + ' 50 50)'}
              d="M47 52V30L44 25L50 8L56 25L53 30V52Z"
            />
          </g>
          <circle cx="50" cy="50" r="6.5" fill={brass} stroke="#4d1516" strokeWidth="1.4" />
        </>
      )}
    </svg>
  );
}
