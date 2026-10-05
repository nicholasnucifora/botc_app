import type { TeamCounts } from '../../engine/setup/counts';

const TEAMS: ReadonlyArray<[keyof TeamCounts, string]> = [
  ['townsfolk', 'Townsfolk'],
  ['outsider', 'Outsiders'],
  ['minion', 'Minions'],
  ['demon', 'Demon'],
];

/** "4/5 Townsfolk" etc., green when right and red when not (no target: just the count). */
export function TeamCountsBar({
  actual,
  expected,
}: {
  actual: TeamCounts;
  expected: TeamCounts | null;
}) {
  return (
    <div className="counts" aria-label="Character counts">
      {TEAMS.map(([team, label]) => {
        const status = !expected ? '' : actual[team] === expected[team] ? 'ok' : 'off';
        return (
          <div key={team} className={`count ${status}`}>
            <strong>
              {actual[team]}
              {expected && <span className="muted">/{expected[team]}</span>}
            </strong>
            {label}
          </div>
        );
      })}
    </div>
  );
}
