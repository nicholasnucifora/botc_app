// Line art for the preview toolbar and the Storyteller's clock.
const marks = {
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 16v-5h-1m1-4v.4M10.8 16h2.4',
  undo: 'm8 4-5 5 5 5M4 9h10a6 6 0 0 1 0 12H9',
  desktop: 'M2 4h20v13H2zM12 17v3m-4 0h8',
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
  'M18 10Q12 5 4 6v20q8-1 14 4 6-5 14-4V6q-8-1-14 4v20M2 10H1v19q8-1 17 3 9-4 17-3V10h-1M8 11l3 1 3 5-3 4-3-5 3-4M22 13l6-2m-6 6 6-2m-6 6 6-2',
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

// Each shroud fits the same space on a token and in the key.
export function Drape({ layout = 0 }: { layout?: number }) {
  return (
    <svg
      className="seat-shroud"
      viewBox="0 0 40 62"
      aria-hidden="true"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {layout === 0 && (
        <>
          <path fill="#15151c" stroke="#a29c91" strokeWidth="1.5" d="M3 3H37V60L20 45 3 60Z" />
          <path fill="none" stroke="#595764" strokeWidth="2" d="M7 7v44l13-11 13 11V7M4 7h32" />
          <path
            fill="none"
            stroke="#aaa6a7"
            strokeWidth="2.8"
            d="M12 37q14-6 6-16c-7-9-13 6-5 6m6-12c12-13 17 8 7 7q-5 0-2-5m5 11c-9-1-12 12-3 9"
          />
          <path fill="#75717d" d="M10 12q9-4 7 4Z M28 31l3-1-3 6Z M10 32l-1-4 6 2Z" />
          <path fill="#28272d" stroke="#88858a" d="M1 2h38v5H1z" />
        </>
      )}
      {layout === 1 && (
        <>
          <path d="M2 2H38L35 58 20 46 5 58Z" fill="#0f151d" stroke="#b8c6c8" strokeWidth="1.6" />
          <path d="M6 6h28l-2 45-12-10L8 51Z" fill="none" stroke="#676f76" strokeWidth="1.5" />
          <path fill="#aebdc6" d="M12 38q-4-6 0-14l3 4-1-8q5-8 15-11l-2 12-6 5 5-1q-4 10-14 13Z" />
          <path d="M12 39 24 16" fill="none" stroke="#25262a" strokeWidth="2" />
          <path d="M9 44l6-11" stroke="#e5e2d4" strokeWidth="2" />
        </>
      )}
      {layout === 2 && (
        <>
          <path
            d="M2 3Q20 7 38 3L35 48 25 57 20 41 13 59 5 49Z"
            fill="#1d1423"
            stroke="#c3a7b3"
            strokeWidth="1.5"
          />
          <path fill="#5d435e" d="m6 7 7 3-3 37Zm9 4 4 3-6 39Zm18-4-6 3 4 36Zm-9 5-3 2 5 36Z" />
          <path
            d="M4 10Q20 41 36 10M5 5Q20 29 35 5"
            fill="none"
            stroke="#ddc8b3"
            strokeWidth="1.6"
          />
          <path d="M20 23q-8 10 0 10t0-10" fill="#d0b48e" />
        </>
      )}
      {layout === 3 && (
        <>
          <path d="M1 3H39V57L20 50 1 57Z" fill="#101015" stroke="#b4a78f" strokeWidth="2" />
          <path d="M5 8h30M5 50l15-5 15 5" stroke="#806f5d" strokeWidth="2" />
          <path
            d="M10 14h20M10 39h20M12 14c0 14 16 11 16 25M28 14c0 14-16 11-16 25"
            fill="none"
            stroke="#dcd0b5"
            strokeWidth="2.5"
          />
          <path d="M15 19h10l-5 6ZM14 38l6-6 6 6Z" fill="#dfc693" />
        </>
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
