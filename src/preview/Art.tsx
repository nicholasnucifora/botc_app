import { useId } from 'react';
import type { Clock } from './homeDesign';
export { Icon } from '../ui/components/LineIcon';
export { Drape } from '../ui/components/Drape';

type Marks = 'diamonds' | 'ticks' | 'dots' | 'points' | 'roman' | 'quarters' | 'none';
interface Face {
  hour: 3 | 4;
  marks: Marks;
  hands: 'lance' | 'sword' | 'baton' | 'spade';
  rim: number;
  red: string;
  shade: string;
}

const faces: Record<Clock, Face> = {
  Gothic: { hour: 4, marks: 'diamonds', hands: 'lance', rim: 46, red: '#851a32', shade: '#390a21' },
  Chime: { hour: 3, marks: 'ticks', hands: 'baton', rim: 45, red: '#a72737', shade: '#570e25' },
  Lancet: { hour: 4, marks: 'points', hands: 'sword', rim: 47, red: '#7f1428', shade: '#300a1b' },
  Ember: { hour: 4, marks: 'quarters', hands: 'spade', rim: 47, red: '#b52a31', shade: '#560916' },
  Chapel: { hour: 3, marks: 'none', hands: 'lance', rim: 46, red: '#a12232', shade: '#47091f' },
  Cardinal: { hour: 4, marks: 'points', hands: 'baton', rim: 45, red: '#9b182a', shade: '#42091a' },
  Ruby: { hour: 4, marks: 'dots', hands: 'sword', rim: 45, red: '#b52942', shade: '#570f2a' },
  Thorn: { hour: 3, marks: 'diamonds', hands: 'spade', rim: 47, red: '#6a1428', shade: '#33091f' },
  Roman: { hour: 4, marks: 'roman', hands: 'baton', rim: 46, red: '#861d32', shade: '#440c21' },
  Belfry: { hour: 4, marks: 'dots', hands: 'lance', rim: 45, red: '#92152c', shade: '#410e20' },
  Eclipse: {
    hour: 3,
    marks: 'quarters',
    hands: 'sword',
    rim: 47,
    red: '#922136',
    shade: '#40091e',
  },
  Wick: { hour: 4, marks: 'ticks', hands: 'spade', rim: 46, red: '#851a32', shade: '#390a21' },
};

// The twelve o'clock mark shares its space with the long hand. Keep the other
// marks short enough to leave a gap between the hour hand and the frame.
function Indices({ face }: { face: Face }) {
  const { marks } = face;
  if (marks === 'none') return null;
  if (marks === 'roman')
    return (
      <g fill="none" stroke="currentColor" strokeWidth="2.8">
        <path d="M39 8L46 18M46 8L39 18M52 8V18M58 8V18 M81 44H92M81 50H92M81 56H92 M40 81L44 92H45L49 81M56 81V92 M10 44V56M16 44L23 56M23 44L16 56" />
      </g>
    );
  return Array.from({ length: 12 }, (_, i) => {
    const main = i % 3 === 0;
    if (i === 0 || (i === face.hour && main)) return null;
    if (!main && (marks === 'quarters' || marks === 'points')) return null;
    return (
      <g key={i} transform={`rotate(${i * 30} 50 50)`}>
        {marks === 'diamonds' &&
          (main ? <path d="M50 6L55 13L50 21L45 13Z" /> : <circle cx="50" cy="16" r="2.2" />)}
        {marks === 'dots' && <circle cx="50" cy="13" r={main ? 4 : 2} />}
        {marks === 'ticks' && <path d={main ? 'M46 9H54V21H46Z' : 'M48 10H52V17H48Z'} />}
        {marks === 'points' && <path d="M41 11L50 7L59 11L50 22Z" />}
        {marks === 'quarters' && <path d="M47 9H53V20H47Z" />}
      </g>
    );
  });
}

// Large areas of colour, so the silhouette survives at 37px.
function Ornament({ dial, brass }: { dial: Clock; brass: string }) {
  switch (dial) {
    case 'Gothic':
      return <circle cx="50" cy="50" r="40" fill="none" stroke={brass} strokeWidth="1.4" />;
    case 'Lancet':
      return (
        <g stroke={brass} strokeWidth="2" fill="none">
          <path d="M15 73V47Q15 24 50 6Q85 24 85 47V73M23 80V48Q23 30 50 15Q77 30 77 48V80" />
        </g>
      );
    case 'Ember':
      return <path d="M9 36C19 70 48 88 87 65C66 113 1 94 9 36" fill="#d04633" opacity=".79" />;
    case 'Chapel':
      return (
        <g transform="rotate(45 50 50)">
          {[0, 90, 180, 270].map((angle) => (
            <path
              key={angle}
              transform={`rotate(${angle} 50 50)`}
              d="M30 30C30 1 70 1 70 30Q50 40 30 30Z"
              fill="#9f2536"
              stroke={brass}
              strokeWidth="2.5"
            />
          ))}
        </g>
      );
    case 'Cardinal':
      return <circle cx="50" cy="50" r="38" fill="none" stroke="#c58b49" strokeWidth="2.2" />;
    case 'Ruby':
      return (
        <>
          {Array.from({ length: 8 }, (_, i) => (
            <path
              key={i}
              transform={`rotate(${i * 45} 50 50)`}
              d="M19 19L50 6L50 50Z"
              fill={i % 2 ? '#230719' : '#ee5a48'}
              opacity=".24"
            />
          ))}
        </>
      );
    case 'Thorn':
      return (
        <g fill="none" stroke={brass} strokeWidth="2.6">
          {[0, 90, 180, 270].map((a) => (
            <path
              key={a}
              transform={`rotate(${a} 50 50)`}
              d="M50 13Q20 13 20 45M37 19L27 19L26 30"
            />
          ))}
        </g>
      );
    case 'Eclipse':
      return <path d="M78 21A40 40 0 1 0 78 79A34 34 0 1 1 78 21Z" fill={brass} />;
    default:
      return null;
  }
}

function Hands({ face, brass, candle }: { face: Face; brass: string; candle: boolean }) {
  const roman = face.marks === 'roman';
  const hour = {
    lance: 'M46 51V37L42 32L50 19L58 32L54 37V51Z',
    sword: 'M46 51V33H41V28H46L50 14L54 28H59V33H54V51Z',
    baton: 'M45 51V24L50 20L55 24V51Z',
    spade: 'M46 51V37Q39 35 44 28L50 16L56 28Q61 35 54 37V51Z',
  }[face.hands];
  return (
    <g fill="#fff0d0" stroke="#321018" strokeWidth="1.8" strokeLinejoin="round">
      <path data-hand="hour" transform={`rotate(${face.hour * 30} 50 50)`} d={hour} />
      <g data-hand="minute">
        {candle ? (
          <>
            <path d="M45 51V29H55V51Z" />
            <path d="M51 7C52 15 66 21 50 28C37 26 45 16 51 7" fill="#ffbf6e" />
          </>
        ) : (
          <path
            d={
              roman
                ? 'M46 51V28L50 22L54 28V51Z'
                : face.hands === 'baton'
                  ? 'M46 51V15H54V51Z'
                  : 'M46.5 51V30L43 25L50 9L57 25L53.5 30V51Z'
            }
          />
        )}
      </g>
      <circle cx="50" cy="50" r="6.8" fill={brass} />
    </g>
  );
}

export function Brand({ dial }: { dial: Clock }) {
  const id = useId();
  const face = faces[dial];
  const brass = 'url(#' + id + '-brass)';
  const tower = dial === 'Belfry';
  const rim =
    dial === 'Ruby'
      ? 'M30 2H70L98 30V70L70 98H30L2 70V30Z'
      : 'M50 1a49 49 0 1 1 0 98a49 49 0 1 1 0-98Z';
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
          <stop stopColor={face.red} />
          <stop offset=".7" stopColor={face.shade} />
          <stop offset="1" stopColor="#260919" />
        </radialGradient>
      </defs>
      {tower && (
        <path
          d="M12 96V38L19 12L23 29L50 1L77 29L81 12L88 38V96Z"
          fill="#590f24"
          stroke={brass}
          strokeWidth="3"
        />
      )}
      <g transform={tower ? 'translate(12 19) scale(.76)' : undefined}>
        <path d={rim} fill={brass} stroke="#41222a" strokeWidth="1.5" />
        <circle cx="50" cy="50" r={face.rim} fill={'url(#' + id + '-red)'} />
        <Ornament dial={dial} brass={brass} />
        <g fill={brass} color="#efcb86">
          <Indices face={face} />
        </g>
        <Hands face={face} brass={brass} candle={dial === 'Wick'} />
      </g>
    </svg>
  );
}
