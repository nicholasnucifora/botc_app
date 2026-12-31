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
