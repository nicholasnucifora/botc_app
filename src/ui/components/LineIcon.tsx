// Line art for the preview toolbar and the Storyteller's clock.
const marks = {
  plus: 'M12 4v16M4 12h16',
  lock: 'M7 10V7a5 5 0 0 1 10 0v3M5 10h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1ZM12 14v3',
  logout: 'M10 3H4v18h6M9 12h12m-5-5 5 5-5 5',
  print: 'M6 8V3h12v5M6 17H2V8h20v9h-4M6 14h12v7H6zM18 11h1',
  import: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  archive: 'M3 4h18v4H3zM5 8v12h14V8m-10 4h6',
  move: 'M3 7V5h6l2 2h9a1 1 0 0 1 1 1v11H3V7ZM8 13h8m-3-3 3 3-3 3',
  trash: 'M3 6h18M9 6V3h6v3m-10 0 1 15h12l1-15m-9 4v7m4-7v7',
  stats: 'M4 20V10h4v10zm6 0V4h4v16zm6 0v-7h4v7z',
  settings:
    'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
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
  close: 'M5 5l14 14M19 5 5 19',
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
