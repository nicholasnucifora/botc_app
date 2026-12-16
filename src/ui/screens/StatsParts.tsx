export function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat-tile">
      <span className="stat-tile-label">{label}</span>
      <span className="stat-tile-value">{value}</span>
    </div>
  );
}

export function MiniTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="mini-tile">
      <span className="mini-tile-label">{label}</span>
      <span className="mini-tile-value">{value}</span>
    </div>
  );
}

type Tone = 'good' | 'evil' | 'accent';

/** A thin bar on a track: `parts` stack up from the left, out of `of`. */
export function Bar({
  parts,
  of,
}: {
  parts: ReadonlyArray<{ tone: Tone; value: number }>;
  of: number;
}) {
  return (
    <span className="bar-track" aria-hidden="true">
      {parts
        .filter((p) => p.value > 0)
        .map((p) => (
          <span
            key={p.tone}
            className={`fill ${p.tone}`}
            style={{ width: `${(p.value / Math.max(1, of)) * 100}%` }}
          />
        ))}
    </span>
  );
}

/** Good vs evil as one bar split in two. */
export function SplitBar({
  good,
  evil,
  tall = false,
}: {
  good: number;
  evil: number;
  tall?: boolean;
}) {
  return (
    <span className={`split-bar${tall ? ' tall' : ''}`} aria-hidden="true">
      {good > 0 && <span className="fill good" style={{ flexGrow: good }} />}
      {evil > 0 && <span className="fill evil" style={{ flexGrow: evil }} />}
    </span>
  );
}

export function Swatch({ tone }: { tone: Tone }) {
  return <span className={`swatch ${tone}`} aria-hidden="true" />;
}

export function TeamLegend() {
  return (
    <span className="legend">
      <span>
        <Swatch tone="good" />
        Good
      </span>
      <span>
        <Swatch tone="evil" />
        Evil
      </span>
    </span>
  );
}
