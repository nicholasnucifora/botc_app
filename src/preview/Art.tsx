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
// Small folded cloth banners. Each legend uses the same cut and embroidery as its seats.
const cuts = [
  'M3 3Q20 7 37 3L36 50 20 59 4 50Z',
  'M3 3H37L35 59 20 48 5 59Z',
  'M3 3H37L36 37Q34 52 20 59Q6 52 4 37Z',
  'M3 3H37V52L29 48 20 59 11 48 3 52Z',
];
export function Drape({ layout = 1 }: { layout?: number }) {
  return (
    <svg className="seat-shroud" viewBox="0 0 40 62" aria-hidden="true">
      <path d={cuts[layout]} fill="#110f15" stroke="#c1aa80" strokeWidth="1.35" />
      <path d="M6 6 12 7 8 44ZM34 6 28 7 32 44Z" fill="#49424e" opacity=".76" />
      <path d="M3 3H37M7 7H33" stroke="#dac59e" strokeWidth="1.4" />
      <path d="M20 12Q22 24 29 26Q22 28 20 40Q18 28 11 26Q18 24 20 12" fill="#f5e4be" />
      <path
        d="m13 16 2.4 4m11.6-4-2.4 4M13 36l2.4-4M27 36l-2.4-4"
        fill="none"
        stroke="#c5b497"
        strokeWidth="1.4"
      />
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
