// Line art for the preview toolbar and the Storyteller's clock.
const marks = {
  bell: 'M4 17h16l-2-3v-4a6 6 0 1 0-12 0v4zM10 20q2 3 4 0M12 4V2M3 5 1 9m20-4 2 4',
  refresh: 'M20 10a8 8 0 1 0-1 7M20 4v6h-6',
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

// The rim and hands are cut a little heavier than scale to stay legible at phone size.
function ClockFace({ dark = false }: { dark?: boolean }) {
  const ink = dark ? '#ffe6ab' : '#311c24';
  return (
    <g fill={ink}>
      <circle r="32" fill="#311b22" stroke="#986034" strokeWidth="2" />
      <circle r="30.5" fill={dark ? '#211b2b' : '#fff0c9'} stroke="#f8c876" strokeWidth="3" />
      <circle r="26.5" fill="none" stroke={ink} strokeWidth=".9" />
      {Array.from({ length: 12 }, (_, i) => (
        <path
          key={i}
          d={i % 3 === 0 ? 'M-2 -25H2V-17H-2Z' : 'M-1.35 -25H1.35V-20H-1.35Z'}
          transform={'rotate(' + i * 30 + ')'}
        />
      ))}
      <path
        d="M-12 -7L0 0 9 -15"
        fill="none"
        stroke={ink}
        strokeWidth="4.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle r="4" fill={ink} />
      <circle r="1.6" fill="#d59148" />
      <path fill="#fff1be" opacity=".82" d="M-29-13A32 32 0 0 1 20-25Q-5-40-29-13Z" />
    </g>
  );
}
const drops = (
  <g>
    <path
      fill="#9f1631"
      d="M-29 14Q-23 22-17 21C-8 19-10 27 1 24S9 27 17 24Q25 22 29 14Q26 24 18 28C13 31 18 38 13 39C8 39 13 32 8 32C1 32 10 47 2 48C-6 48 2 30-7 31Q-12 31-11 38C-10 44-18 44-17 38Q-15 29-20 27Q-26 24-29 14Z"
    />
    <path
      fill="#ef3946"
      d="M-25 20Q-21 24-14 23C-6 22-8 29 4 26Q13 25 15 28C4 28-3 29-1 40Q-1 47 3 45C-3 51-5 45-4 38C-3 26-14 28-15 35Q-14 28-21 26Z"
    />
    <path
      stroke="#ffac91"
      strokeLinecap="round"
      strokeWidth="1.8"
      fill="none"
      d="M-17 24l4 .6M-2 39q-1 5 1 6M-16 38v2M12 35v2"
    />
  </g>
);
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
  return (
    <svg className="timepiece" width="44" height="49" viewBox="-41 -42 82 92" aria-hidden="true">
      {layout === 2 && (
        <g fill="#382531" stroke="currentColor" strokeWidth="2">
          <path d="M-33 30V-16L-40-21H-30V-34L-25-24L0-40L25-24L30-34V-21H40L33-16V30L27 25Q0 37-27 25Z" />
          <path d="M-32-15 0-36 32-15M-37 20H37" fill="none" />
        </g>
      )}
      {layout === 3 && (
        <g stroke="currentColor" strokeWidth="3" fill="#382531">
          <circle cy="-32" r="8" />
          <path d="M-6-30H6V-22H-6Z" />
          <path d="M-24-18-31-25-36-20-29-12M24-18 31-25 36-20 29-12" />
        </g>
      )}
      <g
        transform={
          layout === 3
            ? 'translate(0 4) scale(.94)'
            : layout === 2
              ? 'scale(.94)'
              : 'translate(0 -3) scale(1.08)'
        }
      >
        <ClockFace dark={layout === 3} />
        {drops}
      </g>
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
