import { useEffect, useMemo, useRef, useState } from 'react';
import {
  MIN_TREND_GAMES,
  ROLLING_GAMES,
  winRateHistory,
  type PlayerStats,
  type RateMode,
  type Stats,
} from '../../engine/history/stats';
import { Avatar } from '../components/Avatar';

const COLORS = [
  '#73c6ff',
  '#ffa77d',
  '#77e0ad',
  '#d79aff',
  '#f5d470',
  '#ff7ba1',
  '#6be4ea',
  '#bab2ff',
  '#c1dd74',
  '#ff8c75',
  '#8ca4ff',
  '#f0aadd',
];
const percent = (n: number) => Math.round(100 * n) + '%';

interface Series {
  key: string;
  name: string;
  photo: string | null;
  color: string;
  games: number;
  points: (number | null)[];
  missed: Set<number>;
}

export function WinRateChart({
  stats,
  everyone,
  mine,
  person,
}: {
  stats: Stats;
  everyone: PlayerStats[];
  mine?: string | undefined;
  person: (player: PlayerStats) => { name: string; photo: string | null };
}) {
  const [mode, setMode] = useState<RateMode>('rolling');
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());
  const [focus, setFocus] = useState<string | null>(null);
  const palette = useMemo(
    () =>
      new Map(
        everyone.map((p, i) => [
          p.key,
          COLORS[i] ?? `hsl(${Math.round(i * 137.508) % 360} 75% 72%)`,
        ]),
      ),
    [everyone],
  );
  const series = useMemo(
    () =>
      winRateHistory(stats, mode)
        .map(({ player, points, missed }): Series => ({
          ...person(player),
          key: player.key,
          games: player.games,
          points,
          missed,
          color: `color-mix(in srgb, ${palette.get(player.key) ?? 'var(--accent)'} var(--trend-strength,100%), black)`,
        }))
        .sort(
          (a, b) => (b.points.at(-1) ?? 0) - (a.points.at(-1) ?? 0) || a.name.localeCompare(b.name),
        ),
    [stats, mode, person, palette],
  );
  const shown = useMemo(() => series.filter((s) => !hidden.has(s.key)), [series, hidden]);
  if (!series.length) return null;
  const toggle = (key: string) => {
    setHidden((old) => {
      const next = new Set(old);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
    setFocus(null);
  };
  const showAll = () => {
    setHidden(new Set());
    setFocus(null);
  };
  return (
    <section className="card win-history" aria-label="Win rate over time">
      <div className="trend-heading">
        <h2>Win rate</h2>
        <div className="segmented compact" role="group" aria-label="Win rate calculation">
          <button aria-pressed={mode === 'rolling'} onClick={() => setMode('rolling')}>
            Last {ROLLING_GAMES} games
          </button>
          <button aria-pressed={mode === 'overall'} onClick={() => setMode('overall')}>
            Overall
          </button>
        </div>
      </div>
      <p className="muted stats-note">
        {mode === 'rolling'
          ? `Each point uses up to that player’s last ${ROLLING_GAMES} games.`
          : 'Each point uses all of that player’s games up to then.'}{' '}
        Players need {MIN_TREND_GAMES} games to appear. Missed games keep the line flat.
      </p>
      <div className="trend-body">
        <div>
          {shown.length ? (
            <Plot mine={mine} lines={shown} focus={focus} onHide={toggle} />
          ) : (
            <div className="empty-plot">
              <button onClick={showAll}>Show all players</button>
            </div>
          )}
          <p className="muted stats-note trend-help">
            Tap a line to hide it or a name to toggle it.
            {shown.length > 1 ? ' Shared lines alternate colours.' : ''}
          </p>
        </div>
        <div className="trend-key">
          <div className="trend-key-head">
            <span className="section-title">
              {shown.length} of {series.length} shown
            </span>
            <button
              className="link-button"
              disabled={shown.length === series.length}
              onClick={showAll}
            >
              Show all
            </button>
          </div>
          <div className="trend-people">
            {series.map((s) => {
              const visible = !hidden.has(s.key);
              return (
                <div
                  className="trend-person"
                  data-me={s.key === mine || undefined}
                  key={s.key}
                  onPointerEnter={(e) => {
                    if (e.pointerType === 'mouse' && visible) setFocus(s.key);
                  }}
                  onPointerLeave={() => setFocus(null)}
                >
                  <button
                    className="trend-toggle"
                    aria-pressed={visible}
                    aria-label={`${visible ? 'Hide' : 'Show'} ${s.name}, ${percent(s.points.at(-1)!)}, ${s.games} games`}
                    onClick={() => toggle(s.key)}
                    onFocus={() => {
                      if (visible) setFocus(s.key);
                    }}
                    onBlur={() => setFocus(null)}
                  >
                    <span className="trend-sample" style={{ background: s.color }} />
                    <Avatar name={s.name} size={30} {...(s.photo && { photo: s.photo })} />
                    <span className="trend-identity">
                      <span className="rank-name">
                        {s.name}
                        {s.key === mine && <small> · You</small>}
                      </span>
                      <small>{s.games} games</small>
                    </span>
                    <strong style={{ color: s.color }}>{percent(s.points.at(-1)!)}</strong>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

function ticks(count: number, width: number) {
  const slots = Math.max(2, Math.floor(width / (count < 10 ? 24 : 46)));
  const step = Math.ceil((count - 1) / slots);
  const values = [1];
  for (let n = step === 1 ? 2 : step; n < count; n += step) {
    if (n - 1 >= step * 0.5 && count - n >= step * 0.5) values.push(n);
  }
  return [...values, count];
}

/** Interleave colours along identical segments without moving anyone off their real rate.
 * Batch strokes of the same style into one path even in long histories. */
function paths(lines: Series[], width: number, height: number) {
  const count = lines[0]!.points.length;
  const x = (index: number) => 43 + ((width - 56) * index) / (count - 1);
  const y = (value: number) => 14 + (height - 51) * (1 - value);
  const strokes = new Map<string, { color: string; d: string; dash: string; offset: number }>();
  const coords = lines.map((s) =>
    s.points.map((p, i) => (p === null ? null : `${x(i).toFixed(2)},${y(p).toFixed(2)}`)),
  );
  for (let i = 1; i < count; i++) {
    const shared = new Map<string, string[]>();
    coords.forEach((points, j) => {
      if (points[i - 1] == null) return;
      const segment = `M${points[i - 1]}L${points[i]}`;
      const colors = shared.get(segment) ?? [];
      colors.push(lines[j]!.color);
      shared.set(segment, colors);
    });
    for (const [d, colors] of shared) {
      const length = Math.min(9, (width - 56) / (count - 1) / colors.length);
      colors.forEach((color, j) => {
        const key = `${color}/${colors.length}/${j}`;
        const stroke = strokes.get(key) ?? {
          color,
          d: '',
          dash: colors.length === 1 ? 'none' : `${length} ${length * (colors.length - 1)}`,
          offset: -j * length,
        };
        stroke.d += d;
        strokes.set(key, stroke);
      });
    }
  }
  const ends = new Map<string, { cx: number; cy: number; colors: string[] }>();
  for (const s of lines) {
    const cx = x(s.points.length - 1),
      cy = y(s.points.at(-1)!);
    const key = cx + ',' + cy;
    const end = ends.get(key) ?? { cx, cy, colors: [] };
    end.colors.push(s.color);
    ends.set(key, end);
  }
  return {
    x,
    y,
    count,
    strokes: [...strokes.values()],
    polylines: coords.map((points) => points.join(' ').trim()),
    ends: [...ends.values()],
  };
}

function Plot({
  mine,
  lines,
  focus,
  onHide,
}: {
  mine: string | undefined;
  lines: Series[];
  focus: string | null;
  onHide: (key: string) => void;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ width: 320, height: 240 });
  const [hover, setHover] = useState<{ key: string; index: number } | null>(null);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      if (entry?.contentRect.width)
        setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  const { width, height } = size;
  const { x, y, count, strokes, polylines, ends } = useMemo(
    () => paths(lines, width, height),
    [lines, width, height],
  );
  const selected = lines.length === 1 ? 0 : lines.findIndex((s) => s.key === (focus ?? hover?.key));
  const personal = lines.findIndex((s) => s.key === mine);
  const active = lines[selected];
  const start = active?.points.findIndex((p) => p !== null) ?? 0;
  const index =
    active && hover?.key === active.key
      ? Math.max(start, Math.min(hover.index, count - 1))
      : count - 1;
  const value = active?.points[index];
  const px = x(index);
  const compact = width < 500;
  return (
    <div className={compact ? 'trend-plot compact' : 'trend-plot'}>
      <svg
        ref={ref}
        role="img"
        aria-label={`Win rate from 0 to 100 percent across ${count} group games. ${lines.map((s) => s.name + ' ' + percent(s.points.at(-1)!)).join(', ')}`}
        onPointerLeave={() => setHover(null)}
      >
        {[1, 0.75, 0.5, 0.25, 0].map((rate) => (
          <g key={rate}>
            <line x1={x(0)} x2={x(count - 1)} y1={y(rate)} y2={y(rate)} stroke="var(--border)" />
            <text textAnchor="end" x={x(0) - 9} y={y(rate) + 4}>
              {percent(rate)}
            </text>
          </g>
        ))}
        {ticks(count, width - 56).map((n) => (
          <g key={n}>
            <line
              x1={x(n - 1)}
              x2={x(n - 1)}
              y1={y(1)}
              y2={y(0)}
              stroke="var(--border)"
              strokeDasharray="2 5"
            />
            <text x={x(n - 1)} y={height - 13} textAnchor="middle">
              {n}
            </text>
          </g>
        ))}
        <g
          fill="none"
          strokeWidth={2.75}
          opacity={active?.key ? 0.18 : personal >= 0 ? 0.57 : 1}
          pointerEvents="none"
        >
          {strokes.map(({ color, d, dash, offset }, i) => (
            <path key={i} d={d} stroke={color} strokeDasharray={dash} strokeDashoffset={offset} />
          ))}
          {ends.map(({ cx, cy, colors }, i) => (
            <g key={i} transform={`translate(${cx} ${cy})`}>
              <circle r={5} fill="var(--surface)" />
              {colors.length === 1 ? (
                <circle r={3.5} fill={colors[0]} />
              ) : (
                colors.map((color, j) => (
                  <circle
                    key={j}
                    r={2.25}
                    pathLength={colors.length}
                    stroke={color}
                    strokeWidth={4.5}
                    strokeDasharray={`1 ${colors.length - 1}`}
                    strokeDashoffset={-j}
                  />
                ))
              )}
            </g>
          ))}
        </g>
        {personal >= 0 && !active && (
          <polyline
            className="my-line"
            points={polylines[personal]}
            stroke={lines[personal]!.color}
            strokeWidth={4.5}
            fill="none"
            strokeLinejoin="round"
            strokeLinecap="round"
            pointerEvents="none"
          />
        )}
        {active && value != null && (
          <g pointerEvents="none">
            <circle cx={x(start)} cy={y(active.points[start]!)} r={4} fill={active.color} />
            <polyline
              stroke={active.color}
              fill="none"
              strokeWidth={3.5}
              strokeLinejoin="round"
              points={polylines[selected]}
            />
            <line
              x1={px}
              x2={px}
              y1={y(1)}
              y2={y(0)}
              stroke={active.color}
              strokeDasharray="4 4"
              opacity=".6"
            />
            <circle
              cx={px}
              cy={y(value)}
              r={5}
              fill={active.color}
              stroke="var(--surface)"
              strokeWidth={2}
            />
          </g>
        )}
        {lines.map((s, i) => (
          <polyline
            key={s.key}
            points={polylines[i]}
            strokeWidth="13"
            stroke="transparent"
            fill="none"
            strokeLinecap="round"
            style={{ cursor: 'pointer' }}
            onPointerMove={(e) => {
              if (e.pointerType !== 'mouse') return;
              const offset = e.clientX - ref.current!.getBoundingClientRect().left;
              const index = Math.max(0, Math.round((offset - x(0)) / (x(1) - x(0))));
              setHover({ key: s.key, index });
            }}
            onPointerLeave={() => setHover(null)}
            onClick={() => {
              setHover(null);
              onHide(s.key);
            }}
          />
        ))}
      </svg>
      <div className="trend-axis">Group game number</div>
      {active && value != null && (
        <div
          className="trend-callout"
          style={{
            borderColor: active.color,
            left: compact ? 0 : Math.max(0, Math.min(width - 184, px - 92)),
            top: compact ? '100%' : y(value) + (y(value) < 84 ? 14 : -72),
          }}
        >
          <Avatar name={active.name} size={30} {...(active.photo && { photo: active.photo })} />
          <span className="trend-identity">
            <strong className="rank-name">{active.name}</strong>
            <small>
              Game {index + 1}
              {active.missed.has(index) ? ' · Missed' : ''}
            </small>
          </span>
          <strong style={{ color: active.color }}>{percent(value)}</strong>
        </div>
      )}
    </div>
  );
}
