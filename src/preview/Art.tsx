// Line art for the preview toolbar and the Storyteller's clock.
const marks = {
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 16v-5h-1m1-4v.4M10.8 16h2.4',
  undo: 'm8 4-5 5 5 5M4 9h10a6 6 0 0 1 0 12H9',
  desktop: 'M2 4h20v13H2zM12 17v3m-4 0h8',
  jump: 'M12 3v17m-7-7 7 7 7-7',
  down: 'm5 9 7 7 7-7',
  edit: 'm4 15 12-12 5 5L9 20l-6 1Z M13 6l5 5M4 15l5 5',
  link: 'M9 10l5-5a4 4 0 0 1 6 6l-3 3M15 14l-5 5a4 4 0 0 1-6-6l3-3M8 16l8-8',
  sheets: 'M5 3h12v15H5Zm4 18h11V6',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
  home: 'M3 10 12 3l9 7v11H3ZM9 21v-8h6v8',
  bag: 'M9 8 6 3h12l-3 5M8 8h8M9 8C1 15 1 21 8 21h8c7 0 7-6-1-13M8 11l-2 1M12 13v4m-2-2h4',
  day: 'M16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  night: 'M20.8 14.1a9.4 9.4 0 0 1-11-11A9.4 9.4 0 1 0 20.8 14.1ZM17 3v5m-2.5-2.5h5',
  split: 'M3 4h18v16H3zM12 4v16m3-13v10m3-10v10',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  back: 'M20 12H4m6-6-6 6 6 6',
  next: 'm9 6 6 6-6 6',
  pin: 'M12 22s7-8 7-13a7 7 0 0 0-14 0c0 5 7 13 7 13ZM15 9a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  people:
    'M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M2 21v-1a8 6 0 0 1 16 0v1m-1-18a4 4 0 0 1 0 8m2 4q3 1 3 5',
  check: 'm4 12 5 5L20 6',
  play: 'M7 4v16l12-8Z',
  pause: 'M8 5v14m8-14v14',
  eye: 'M2 12Q12-3 22 12 12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  hide: 'M3 3l18 18M9 5.5Q16 4 22 12l-3 3.6M15 18.5Q8 20 2 12l3-3.6M10 10a3 3 0 0 0 4 4',
  book: 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  shuffle: 'M3 6h2q3 0 7 6t7 6h2m-3-3 3 3-3 3M3 18h2q2 0 4-3m6-6q2-3 4-3h2m-3-3 3 3-3 3',
  phone: 'M8 2h8q2 0 2 2v16q0 2-2 2H8q-2 0-2-2V4q0-2 2-2ZM11 19h2',
};
export type Mark = keyof typeof marks;
export function Icon({ name, size = 19 }: { name: Mark; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={marks[name]} />
    </svg>
  );
}
// Small masthead marks, independent of the artwork on the game in progress.
const insignia = [
  'M4 32h28M8 32V13h20v19M6 13 18 2l12 11M11 10V5h2M18 2V0M15 32v-5a3 3 0 1 1 6 0v5M18 15a4 4 0 1 1 0 8 4 4 0 1 1 0-8m0 1.5V19l2 1',
  'M12 9h12l5 5H7ZM16 9V6a3.5 3.5 0 1 1 4 0v3M9 14l3 14h12l3-14M9 32l3-4h12l3 4ZM18 18q-5 6 0 7 5-1 0-7ZM5 19l-3-1m4 6-3 1m28-6 3-1m-4 6 3 1',
  'M27 5A15 15 0 1 0 32 23 13 13 0 0 1 27 5ZM26 9q0 5-5 6 5 0 5 6 0-6 5-6-5-1-5-6ZM8 18q1 8 9 10m-9-13 1-2',
  'M4 27q5-3 5-13a9 9 0 0 1 18 0q0 10 5 13ZM15 5a3 3 0 1 1 6 0M14 27a4 4 0 0 0 8 0M9 22h18M13 15q0-4 3-5M5 8l-2 6m28-6 2 6',
];
export function Brand({ layout }: { layout: number }) {
  return (
    <svg
      width="34"
      height="34"
      viewBox="0 -1 36 38"
      aria-hidden="true"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
      strokeLinecap="round"
      fill="none"
    >
      <path d={insignia[layout]} />
    </svg>
  );
}

// A short black banner folded over the rim. Keep the relief tonal so that
// the silhouette reads first, even in the small vote key.
export function Drape({ layout = 0 }: { layout?: number }) {
  return (
    <svg className="seat-shroud" viewBox="0 0 48 65" aria-hidden="true" strokeLinejoin="round">
      <path
        fill="#070709"
        stroke="#858180"
        strokeWidth="1.4"
        d="M3 6Q3 1 8 1H40Q45 1 45 6V63L24 46 3 63Z"
      />
      <path d="M5 6H43V59L24 43 5 59Z" fill="#1c1c20" />
      <path d="M8 7H40V52L24 39 8 52Z" fill="#0c0d10" />
      <path d="M4 60V5Q4 2 8 2H40Q44 2 44 5" stroke="#b8b3ad" strokeWidth="1.2" fill="none" />
      <path d="M6 5H42M6 56 24 41 42 56" stroke="#48474b" strokeWidth="1.8" fill="none" />
      {layout === 0 && (
        <g fill="#666469">
          <path d="M23 38C28 27 12 25 15 15C17 8 30 7 32 16C34 23 25 26 22 20C21 17 23 14 26 15C23 18 29 21 29 16C28 11 18 12 19 18C21 25 35 30 23 38Z" />
          <path d="M23 36C18 26 8 35 11 20Q13 25 17 25Q23 26 23 36ZM31 29Q38 26 37 17Q30 27 28 24Z M11 32Q19 32 20 40Q11 39 11 32ZM27 39Q29 33 37 30Q37 38 27 39Z" />
          <path d="M10 46Q10 38 15 41ZM38 46Q38 38 33 41ZM10 19V9H18Q11 12 10 19ZM38 19V9H30Q37 12 38 19Z" />
          <path
            d="M16 15Q19 7 28 11M23 19Q26 25 31 20M12 25Q14 28 17 28M29 37Q30 35 36 32"
            fill="none"
            stroke="#97959b"
            strokeWidth="1.2"
          />
        </g>
      )}
      {layout === 1 && (
        <g fill="#676571">
          <path d="M24 8Q11 14 12 29Q15 18 22 16Q17 23 19 32L24 17 29 32Q31 23 26 16Q33 18 36 29Q37 14 24 8Z" />
          <path d="M10 44Q17 42 22 34V25Q17 38 10 36ZM38 44Q31 42 26 34V25Q31 38 38 36Z" />
          <path
            d="M23 9Q13 15 13 20M26 9Q35 14 35 20"
            stroke="#aca7a3"
            strokeWidth="1.6"
            fill="none"
          />
        </g>
      )}
      {layout === 2 && (
        <g fill="none" stroke="#8a8894" strokeWidth="2">
          <path d="M11 45V26Q11 15 24 9Q37 15 37 26V45L24 34Z" />
          <path d="M24 12V32M12 25Q24 16 36 25M12 28Q24 37 36 28" stroke="#53535c" />
          <circle cx="24" cy="23" r="6" fill="#0c0d10" />
          <path d="M26 20Q19 24 27 26Q23 29 20 25Q18 20 26 20" fill="#bab5aa" stroke="none" />
        </g>
      )}
      {layout === 3 && (
        <g>
          <path d="M6 8H42L40 48 24 38 8 48Z" fill="#34323a" />
          <path d="M6 9Q24 19 42 9L35 16 39 47 28 37 24 18 20 37 9 47 13 16Z" fill="#101014" />
          <path
            d="M10 46 14 17 18 37ZM38 46 34 17 30 37ZM24 17 20 36 24 32 28 36Z"
            fill="#53525d"
          />
          <path
            d="M6 9Q24 19 42 9M14 18 11 42M34 18 37 42"
            fill="none"
            stroke="#928e93"
            strokeWidth="1.5"
          />
        </g>
      )}
    </svg>
  );
}

export function Clock() {
  return (
    <svg
      width={48}
      height={48}
      viewBox="-28 -28 56 56"
      fill="none"
      stroke="currentColor"
      aria-hidden="true"
    >
      <path d="M0-27 5-20 20-20 20-5 27 0 20 5 20 20 5 20 0 27-5 20-20 20-20 5-27 0-20-5-20-20-5-20Z" />
      <circle r="21" />
      <circle r="18" />
      {Array.from({ length: 12 }, (_, i) => (
        <path
          key={i}
          d="M0-17v3"
          strokeWidth={i % 3 ? 1 : 2}
          transform={'rotate(' + i * 30 + ')'}
        />
      ))}
      <path d="M-7-5 0 0 6-11" strokeWidth="2.3" strokeLinecap="round" />
      <circle r="2" fill="currentColor" />
    </svg>
  );
}
