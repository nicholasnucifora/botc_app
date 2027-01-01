import { useId } from 'react';
import type { Clock } from './homeDesign';
export { Icon } from '../ui/components/LineIcon';
export { Drape } from '../ui/components/Drape';

// Draw each pair from one silhouette. The tip stops just inside the hour marks,
// even at twelve, where it used to run into the top of the dial.
const hands = {
  lance: 'M46 50V37L42 32L50 19L58 32L54 37V50Z',
  leaf: 'M46 50V39Q38 34 50 19Q62 34 54 39V50Z',
  baton: 'M45 50V24L50 19L55 24V50Z',
  needle: 'M46 50L43 39L50 20L57 39L54 50Z',
};
const cases = {
  round: 'M50 1a49 49 0 1 1 0 98a49 49 0 1 1 0-98Z',
  octagon: 'M30 2H70L98 30V70L70 98H30L2 70V30Z',
  cushion: 'M50 2Q82 2 90 10Q98 18 98 50T90 90Q82 98 50 98T10 90Q2 82 2 50T10 10Q18 2 50 2Z',
  plaque: 'M16 3H84Q84 16 97 16V84Q84 84 84 97H16Q16 84 3 84V16Q16 16 16 3Z',
};
const quarters = {
  diamond: 'M50 6L55 10.5L50 15L45 10.5Z',
  point: 'M42 10L50 7L58 10L50 15Z',
  dot: 'M46.5 11a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0',
  bar: 'M47 7H53V15H47Z',
  arch: 'M44 12L50 6L56 12L50 16Z',
};
interface Face {
  hour: 3 | 4;
  hand: keyof typeof hands;
  shape: keyof typeof cases;
  mark: keyof typeof quarters;
  minorMarks?: 'dots' | 'ticks';
  red: string;
  shade: string;
}

const faces: Record<Clock, Face> = {
  Gothic: {
    hour: 4,
    hand: 'lance',
    shape: 'round',
    mark: 'diamond',
    minorMarks: 'dots',
    red: '#851a32',
    shade: '#390a21',
  },
  Ruby: {
    hour: 4,
    hand: 'lance',
    shape: 'octagon',
    mark: 'dot',
    minorMarks: 'dots',
    red: '#b52942',
    shade: '#570f2a',
  },
  Cardinal: {
    hour: 4,
    hand: 'baton',
    shape: 'round',
    mark: 'point',
    red: '#9b182a',
    shade: '#42091a',
  },
  Garnet: {
    hour: 4,
    hand: 'needle',
    shape: 'octagon',
    mark: 'diamond',
    red: '#a51e38',
    shade: '#460d23',
  },
  Velvet: {
    hour: 3,
    hand: 'leaf',
    shape: 'round',
    mark: 'bar',
    minorMarks: 'ticks',
    red: '#89132b',
    shade: '#370a1c',
  },
  Seal: { hour: 4, hand: 'lance', shape: 'plaque', mark: 'dot', red: '#9c1c35', shade: '#450a1d' },
  Prism: {
    hour: 3,
    hand: 'baton',
    shape: 'octagon',
    mark: 'point',
    red: '#b12c38',
    shade: '#69102b',
  },
  Onyx: {
    hour: 4,
    hand: 'needle',
    shape: 'round',
    mark: 'diamond',
    minorMarks: 'dots',
    red: '#a3253c',
    shade: '#760f27',
  },
  Rosette: { hour: 4, hand: 'leaf', shape: 'round', mark: 'dot', red: '#bd2f48', shade: '#590c24' },
  Signet: {
    hour: 3,
    hand: 'lance',
    shape: 'cushion',
    mark: 'diamond',
    minorMarks: 'dots',
    red: '#8b142c',
    shade: '#350b20',
  },
  Gilt: {
    hour: 4,
    hand: 'baton',
    shape: 'round',
    mark: 'bar',
    minorMarks: 'ticks',
    red: '#ad1e2c',
    shade: '#4d0921',
  },
  Spire: {
    hour: 4,
    hand: 'needle',
    shape: 'octagon',
    mark: 'arch',
    red: '#991633',
    shade: '#350a1c',
  },
};

const quarterTurns = [0, 90, 180, 270];

function Indices({ face, brass }: { face: Face; brass: string }) {
  return quarterTurns.map((angle) => (
    <g key={angle} transform={`rotate(${angle} 50 50)`} fill={brass}>
      <path data-quarter={angle / 30 || 12} d={quarters[face.mark]} />
      {face.minorMarks &&
        [30, 60].map((offset) => (
          <g key={offset} transform={`rotate(${offset} 50 50)`}>
            {face.minorMarks === 'dots' ? (
              <circle cx="50" cy="12" r="2.2" />
            ) : (
              <path d="M48.5 8H51.5V14H48.5Z" />
            )}
          </g>
        ))}
    </g>
  ));
}

function Ornament({ dial, brass }: { dial: Clock; brass: string }) {
  switch (dial) {
    case 'Gothic':
    case 'Cardinal':
      return (
        <circle
          cx="50"
          cy="50"
          r="39"
          fill="none"
          stroke={brass}
          strokeWidth={dial === 'Gothic' ? 1.4 : 2.3}
        />
      );
    case 'Ruby':
    case 'Garnet':
    case 'Prism':
      return Array.from({ length: 8 }, (_, i) => (
        <g key={i} transform={`rotate(${i * 45} 50 50)`}>
          {dial === 'Ruby' && (
            <path d="M19 19L50 6L50 50Z" fill={i % 2 ? '#230719' : '#ee5a48'} opacity=".24" />
          )}
          {dial === 'Garnet' && (
            <>
              <path d="M31 5H69L62 20H38Z" fill={i % 2 ? '#34091b' : '#e6574d'} opacity=".52" />
              <path d="M31 5L38 20L20 38Z" fill="#e58b61" opacity=".25" />
            </>
          )}
          {dial === 'Prism' && (
            <path d="M33 9L50 50L67 9L50 19Z" fill={i % 2 ? '#400917' : '#ff8466'} opacity=".5" />
          )}
        </g>
      ));
    case 'Seal':
    case 'Signet':
      return (
        <g fill={brass}>
          <circle cx="50" cy="50" r="43" fill="none" stroke={brass} strokeWidth="1.5" />
          {quarterTurns.map((angle) => (
            <path
              key={angle}
              transform={`rotate(${angle} 50 50)`}
              d={dial === 'Seal' ? 'M11 21Q18 18 21 11H25L11 25Z' : 'M14 10L19 15L14 20L9 15Z'}
            />
          ))}
        </g>
      );
    case 'Onyx':
      return <circle cx="50" cy="50" r="34.5" fill="#280b1c" stroke={brass} strokeWidth="1.5" />;
    case 'Rosette':
      return Array.from({ length: 8 }, (_, i) => (
        <path
          key={i}
          transform={`rotate(${i * 45} 50 50)`}
          d="M50 48Q18 15 50 5Q82 15 50 48Z"
          fill={i % 2 ? '#790d2d' : '#c63346'}
          stroke="#4a0b20"
          strokeWidth="2"
          opacity=".65"
        />
      ));
    case 'Gilt':
      return <circle cx="50" cy="50" r="39.5" stroke={brass} strokeWidth="10.5" fill="none" />;
    case 'Spire':
      return quarterTurns.map((angle) => (
        <path
          key={angle}
          transform={`rotate(${angle} 50 50)`}
          d="M50 10Q61 20 78 22Q80 39 90 50"
          stroke={brass}
          fill="none"
          strokeWidth="2.4"
        />
      ));
    case 'Velvet':
      return null;
  }
}

export function Brand({ dial }: { dial: Clock }) {
  const id = useId();
  const face = faces[dial];
  const brass = 'url(#' + id + '-brass)';
  const hand = hands[face.hand];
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
      <path d={cases[face.shape]} fill={brass} stroke="#41222a" strokeWidth="1.5" />
      <path
        d={dial === 'Ruby' ? cases.round : cases[face.shape]}
        fill={'url(#' + id + '-red)'}
        transform="translate(4 4) scale(.92)"
      />
      <Ornament dial={dial} brass={brass} />
      <Indices face={face} brass={dial === 'Gilt' ? '#610e25' : brass} />
      <g fill="#fff0d0" stroke="#321018" strokeWidth="1.8" strokeLinejoin="round">
        <path data-hand="hour" transform={`rotate(${face.hour * 30} 50 50)`} d={hand} />
        <path data-hand="minute" d={hand} />
        <circle cx="50" cy="50" r="6.8" fill={brass} />
      </g>
    </svg>
  );
}
