import { TeamTarget } from './SheetChoices';
import { Icon } from './LineIcon';
import { sheetLabels } from '../../engine/setup/sheets';
import { useRedesign } from '../redesign';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { getCharacter } from '../../data/characters';
import type { bagCountGuide, TeamCounts } from '../../engine/setup/counts';
import { CharacterToken } from './CharacterToken';
import { Sheet } from './Sheet';

const TEAMS: ReadonlyArray<[keyof TeamCounts, string]> = [
  ['townsfolk', 'Townsfolk'],
  ['outsider', 'Outsiders'],
  ['minion', 'Minions'],
  ['demon', 'Demon'],
];

type Guide = NonNullable<ReturnType<typeof bagCountGuide>>;
type Choose = (id: string, delta: -1 | 0 | 1 | undefined) => void;
const signed = (n: number) => (n === 0 ? '0' : n > 0 ? `+${n}` : `−${-n}`);
const effect = (n: number | null) => (n === null ? 'Auto' : n === 0 ? 'Same' : signed(n));

function breakdown(guide: Guide) {
  const { playerCount, base, expected, changes } = guide;
  return [
    `${playerCount} players start with ${base.townsfolk} Townsfolk and ${base.outsider} Outsiders.`,
    ...changes.map(({ name, delta }) =>
      delta === null
        ? `${name} follows your picks.`
        : delta === 0
          ? `${name} leaves the counts unchanged.`
          : `${name} changes Outsiders by ${signed(delta)} and Townsfolk by ${signed(-delta)}.`,
    ),
    expected
      ? `Aim for ${expected.townsfolk} Townsfolk and ${expected.outsider} Outsiders.`
      : guide.problem,
  ].join(' ');
}

/** Same private explanation and targets for a prepared bag and a live setup. */
export function TeamCountsBar({
  actual,
  guide,
  onChange,
}: {
  actual: TeamCounts;
  guide: Guide | null;
  onChange: Choose;
}) {
  const modern = useRedesign();
  const [show, setShow] = useState(false);
  const expected = guide?.expected;
  const modified = guide && guide.changes.length > 0;
  const explanation = modified ? breakdown(guide) : undefined;
  return (
    <>
      <div className="counts" aria-label="Character counts">
        {TEAMS.map(([team, label]) => {
          if (modern)
            return (
              <button
                key={team}
                className="count"
                title={'Jump to ' + sheetLabels[team]}
                onClick={(e) =>
                  e.currentTarget
                    .closest('main')
                    ?.querySelector('.script-sheet [data-team="' + team + '"]')
                    ?.scrollIntoView({ block: 'start' })
                }
              >
                <span>
                  {sheetLabels[team]}
                  <Icon name="jump" size={14} />
                </span>
                <TeamTarget team={team} counts={actual} guide={guide} />
              </button>
            );
          const status = !expected ? '' : actual[team] === expected[team] ? 'ok' : 'off';
          const interactive = modified && (team === 'outsider' || team === 'townsfolk');
          const delta = expected && guide ? expected[team] - guide.base[team] : 0;
          const content = (
            <>
              <strong>
                {actual[team]}
                {expected && <span className="muted">/{expected[team]}</span>}
                {delta !== 0 && <small>{signed(delta)}</small>}
              </strong>
              {label}
            </>
          );
          return interactive ? (
            <button
              key={team}
              className={`count adjusted ${status}`}
              title={explanation}
              aria-label={`${label} ${actual[team]} of ${expected?.[team] ?? 'unknown'}. Explain counts`}
              onClick={() => setShow(true)}
            >
              {content}
            </button>
          ) : (
            <div key={team} className={`count ${status}`}>
              {content}
            </div>
          );
        })}
      </div>
      {modified && (
        <>
          {modern ? (
            <div className="bag-modifiers">
              {guide.changes.map((c) => (
                <div key={c.id}>
                  <button onClick={() => setShow(true)} title={explanation} aria-haspopup="dialog">
                    <CharacterToken character={getCharacter(c.id)} size={34} />
                    <span>
                      <strong>{c.name}</strong>
                      {c.delta === null
                        ? 'Outsider count varies'
                        : c.delta === 0
                          ? 'Standard count'
                          : signed(c.delta) +
                            (Math.abs(c.delta) === 1 ? ' Outsider' : ' Outsiders')}
                    </span>
                  </button>
                  {c.options && (
                    <div role="group" aria-label={c.name + ' Outsider adjustment'}>
                      {c.options.map((o) => (
                        <button
                          key={o.delta}
                          title={o.reason ?? undefined}
                          disabled={!!o.reason}
                          aria-pressed={c.selected === o.delta}
                          onClick={() => onChange(c.id, o.delta)}
                        >
                          {signed(o.delta)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <button
              className="count-reasons"
              title={explanation}
              onClick={() => setShow(true)}
              aria-haspopup="dialog"
            >
              <span>Outsiders</span>
              {guide.changes.map((c) => (
                <strong key={c.id}>
                  {c.name} {effect(c.delta)}
                </strong>
              ))}
              <span className="count-arrow" aria-hidden="true">
                ›
              </span>
            </button>
          )}
          {guide.problem && <div className="notice warning">{guide.problem}</div>}
          {show &&
            createPortal(
              <Sheet tall label="Character counts" onClose={() => setShow(false)}>
                <div className="row">
                  <h2 className="grow">Character counts</h2>
                  <button className="primary" onClick={() => setShow(false)}>
                    Done
                  </button>
                </div>
                <table className="count-table">
                  <thead>
                    <tr>
                      <th>Setup</th>
                      <th>Townsfolk</th>
                      <th>Outsiders</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <th>{guide.playerCount} players</th>
                      <td>{guide.base.townsfolk}</td>
                      <td>{guide.base.outsider}</td>
                    </tr>
                    {guide.changes.map(({ id, name, delta }) => (
                      <tr key={id}>
                        <th>
                          <span className="row">
                            <CharacterToken character={getCharacter(id)} size={26} tight />
                            {name}
                          </span>
                        </th>
                        <td>{delta === null ? 'Auto' : signed(-delta)}</td>
                        <td>{delta === null ? 'Auto' : signed(delta)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <th>Target</th>
                      <td>{expected?.townsfolk ?? '—'}</td>
                      <td>{expected?.outsider ?? '—'}</td>
                    </tr>
                  </tfoot>
                </table>
                {guide.changes.map(
                  (c) =>
                    c.options && (
                      <div
                        className="list count-picker"
                        role="group"
                        aria-label={c.name}
                        key={c.id}
                      >
                        <strong>{c.name} · Outsiders</strong>
                        {c.explanation && <span className="muted">{c.explanation}</span>}
                        <div className="row">
                          <button
                            className="chip grow"
                            aria-pressed={c.selected === undefined}
                            onClick={() => onChange(c.id, undefined)}
                          >
                            Auto
                          </button>
                          {c.options.map((o) => (
                            <button
                              className="chip grow"
                              key={o.delta}
                              disabled={!!o.reason}
                              aria-pressed={c.selected === o.delta}
                              onClick={() => onChange(c.id, o.delta)}
                            >
                              {o.delta === 0 ? 'Same' : signed(o.delta)}
                            </button>
                          ))}
                        </div>
                        {c.options.map(
                          (o) =>
                            o.reason && (
                              <span key={o.delta} className="muted">
                                {signed(o.delta)} unavailable. {o.reason}
                              </span>
                            ),
                        )}
                      </div>
                    ),
                )}
                {guide.problem && <div className="notice warning">{guide.problem}</div>}
                <div className="muted count-help">
                  Each extra Outsider replaces one Townsfolk. Minions and Demons stay the same.
                  {guide.changes.some((c) => c.options) &&
                    ' Auto follows the characters you pick. Set a target here to keep it when you use Random.'}
                </div>
              </Sheet>,
              document.body,
            )}
        </>
      )}
    </>
  );
}
