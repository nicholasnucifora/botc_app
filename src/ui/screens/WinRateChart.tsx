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
  points: number[];
}

export function WinRateChart({
  stats,
  everyone,
  person,
}: {
  stats: Stats;
  everyone: PlayerStats[];
  person: (player: PlayerStats) => { name: string; photo: string | null };
}) {
  const chart = useRef<HTMLElement>(null);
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
      winRateHistory(stats, mode).map(({ player, points }): Series => ({
        ...person(player),
        key: player.key,
        points,
        color: palette.get(player.key) ?? 'var(--accent)',
      })),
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
    <section ref={chart} className="card win-history" aria-label="Win rate over time">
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
        Players appear after {MIN_TREND_GAMES} games.
      </p>
      <div className="trend-body">
        <div>
          {shown.length ? (
            <Plot lines={shown} focus={focus} onHide={toggle} />
          ) : (
            <div className="empty-plot">
              <button onClick={showAll}>Show all players</button>
            </div>
          )}
          <p className="muted stats-note trend-help">
            Tap a line to hide it. Tap a name to hide or bring it back.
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
              const alone = visible && shown.length === 1;
              return (
                <div
                  className="trend-person"
                  key={s.key}
                  onPointerEnter={(e) => {
                    if (e.pointerType === 'mouse' && visible) setFocus(s.key);
                  }}
                  onPointerLeave={() => setFocus(null)}
                >
                  <button
                    className="trend-toggle"
                    aria-pressed={visible}
                    aria-label={`${visible ? 'Hide' : 'Show'} ${s.name}, ${percent(s.points.at(-1)!)}, ${s.points.length} games`}
                    onClick={() => toggle(s.key)}
                    onFocus={() => {
                      if (visible) setFocus(s.key);
                    }}
                    onBlur={() => setFocus(null)}
                  >
                    <span className="trend-sample" style={{ background: s.color }} />
                    <Avatar name={s.name} size={30} {...(s.photo && { photo: s.photo })} />
                    <span className="trend-identity">
                      <span className="rank-name">{s.name}</span>
                      <small>{s.points.length} games</small>
                    </span>
                    <strong style={{ color: s.color }}>{percent(s.points.at(-1)!)}</strong>
                  </button>
                  {series.length > 1 && (
                    <button
                      className="trend-only"
                      aria-label={alone ? 'Show all players' : `Only show ${s.name}`}
                      onClick={() => {
                        if (alone) return showAll();
                        if (chart.current && chart.current.getBoundingClientRect().top < 0) {
                          chart.current.scrollIntoView({ block: 'start' });
                        }
                        setHidden(
                          new Set(series.filter((row) => row.key !== s.key).map((row) => row.key)),
                        );
                        setFocus(null);
                      }}
                    >
                      {alone ? 'All' : 'Only'}
                    </button>
                  )}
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
  const slots = Math.max(2, Math.floor(width / 46));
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
  const count = Math.max(...lines.map((s) => s.points.length));
  const x = (index: number) => 43 + ((width - 56) * index) / (count - 1);
  const y = (value: number) => 14 + (height - 51) * (1 - value);
  const strokes = new Map<string, { color: string; d: string; dash: string; offset: number }>();
  const coords = lines.map((s) => s.points.map((p, i) => `${x(i).toFixed(2)},${y(p).toFixed(2)}`));
  for (let i = 1; i < count; i++) {
    const shared = new Map<string, string[]>();
    coords.forEach((points, j) => {
      if (i >= points.length) return;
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
  return { x, y, count, strokes: [...strokes.values()], coords, ends: [...ends.values()] };
}

function Plot({
  lines,
  focus,
  onHide,
}: {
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
  const { x, y, count, strokes, coords, ends } = useMemo(
    () => paths(lines, width, height),
    [lines, width, height],
  );
  const selected = lines.length === 1 ? 0 : lines.findIndex((s) => s.key === (focus ?? hover?.key));
  const active = lines[selected];
  const index =
    active && hover?.key === active.key
      ? Math.min(hover.index, active.points.length - 1)
      : (active?.points.length ?? 1) - 1;
  const value = active?.points[index];
  const px = x(index);
  return (
    <div className="trend-plot">
      <svg
        ref={ref}
        role="img"
        aria-label={`Win rate from 0 to 100 percent across ${count} games played. ${lines.map((s) => s.name + ' ' + percent(s.points.at(-1)!)).join(', ')}`}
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
        <g fill="none" strokeWidth={2.75} opacity={active?.key ? 0.18 : 1} pointerEvents="none">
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
        {active && value !== undefined && (
          <g pointerEvents="none">
            <polyline
              stroke={active.color}
              fill="none"
              strokeWidth={3.5}
              strokeLinejoin="round"
              points={coords[selected]!.join(' ')}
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
            points={coords[i]!.join(' ')}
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
      {active && value !== undefined && (
        <div
          className="trend-callout"
          style={{
            borderColor: active.color,
            left: Math.max(0, Math.min(width - 184, px - 92)),
            top: y(value) + (value > 0.5 ? 14 : -72),
          }}
        >
          <Avatar name={active.name} size={30} {...(active.photo && { photo: active.photo })} />
          <span className="trend-identity">
            <strong className="rank-name">{active.name}</strong>
            <small>Game {index + 1}</small>
          </span>
          <strong style={{ color: active.color }}>{percent(value)}</strong>
        </div>
      )}
      <div className="trend-axis">Games played</div>
    </div>
  );
}
