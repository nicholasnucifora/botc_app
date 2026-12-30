// Line art for the preview toolbar and the Storyteller's clock.
const marks = {
  bell: 'M4 17h16l-2-3v-4a6 6 0 1 0-12 0v4zM10 20q2 3 4 0M12 4V2M3 5 1 9m20-4 2 4',
  refresh: 'M20 10a8 8 0 1 0-1 7M20 4v6h-6',
  layers: 'M2 7 12 2 22 7 12 12ZM2 12l10 5 10-5M2 17l10 5 10-5',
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
const owls = [
  <g key="perch">
    <path d="M8 27Q4 18 9 11L7 3l7 4q4-1 8 0l7-4-2 8q5 7 1 16l-5-6m-10 0-5 6M10 24q8 11 16 0M3 31l30-2m-20 0v3m9-4v3" />
    <circle cx="13" cy="14" r="4.4" />
    <circle cx="23" cy="14" r="4.4" />
    <path strokeWidth="3.5" d="M13 14h.1m10 0h.1" />
    <path fill="currentColor" d="M16.7 18 18 21l1.3-3z" />
  </g>,
  <g key="watch" fill="currentColor" stroke="none" fillRule="evenodd">
    <path d="M1 3Q13 6 18 14 23 6 35 3l-4 10q5 12-13 21Q0 25 5 13ZM5 8l3 5Q4 23 18 31q14-8 10-18l3-5-13 10ZM9 5q9-5 18 0l-9 5z" />
    <path d="M9 13q4 1 8 5-1 7-7 4-4-3-1-9m2.4 5a1.65 1.65 0 1 0 3.3 0 1.65 1.65 0 1 0-3.3 0M27 13q-4 1-8 5 1 7 7 4 4-3 1-9m-2.4 5a1.65 1.65 0 1 1-3.3 0 1.65 1.65 0 1 1 3.3 0M15.2 23 18 21l2.8 2-2.8 5z" />
  </g>,
  <g key="crescent">
    <path
      fill="currentColor"
      stroke="none"
      d="M22 2A16 16 0 1 0 34 22C29 30 14 33 9 20 5 8 16 3 22 2ZM28 3q0 5-4 6 4 .5 4 5 1-4.5 5-5-5-1-5-6Z"
    />
    <path d="M12 24q-3-3 0-8l-1-6 4 3h5l4-3-1 6q3 5 0 10l-6 3zM13 16l4.5 4 4.5-4m-6 6 1.5 2 1.5-2" />
  </g>,
  <g key="quill">
    <path d="M2 12q11 1 16 11 5-10 16-11l-3 10q-8 2-13 10-5-8-13-10ZM3 17q9 2 15 10 6-8 15-10M9 11 7 4l7 3h8l7-3-2 7M11 10q3 7 6 1l1-2 1 2q3 6 6-1M18 15v2" />
  </g>,
];
export function Brand({ layout }: { layout: number }) {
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
      {owls[layout]}
    </svg>
  );
}

// The same relief and silhouette belong on a seat, a night portrait and the seat details.
export function Drape() {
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
