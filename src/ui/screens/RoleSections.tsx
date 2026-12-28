import { findCharacter } from '../../data/characters';
import type { Script } from '../../data/scripts';
import { unsupportedIds } from '../../data/scripts/custom';
import { sheetLabels, sheetTeams, standardTargets } from '../../engine/setup/sheets';
import { CharacterToken } from '../components/CharacterToken';

export type SheetTeam = (typeof sheetTeams)[number];

export function RoleCount({ team, count }: { team: SheetTeam; count: number }) {
  const over = count > standardTargets[team];
  return (
    <span className={over ? 'over-target' : ''}>
      {sheetLabels[team]} ({count})
      {over && <span className="count-note"> above the usual {standardTargets[team]}</span>}
    </span>
  );
}

export function MissingRoles({
  script,
  onRemove,
}: {
  script: Script;
  onRemove?: (id: string) => void;
}) {
  const ids = unsupportedIds(script);
  if (!ids.length) return null;
  return (
    <section className="missing-roles" role="status">
      <strong>
        Unplayable · {ids.length} unsupported {ids.length === 1 ? 'character' : 'characters'}
      </strong>
      <p>
        {onRemove
          ? 'Save this sheet for later or remove each unsupported character to adapt it.'
          : 'This sheet stays here until all characters are supported. Edit a copy to play sooner.'}
      </p>
      <div className="chip-row">
        {ids.map((id) => {
          const label = findCharacter(id)?.name ?? id;
          return onRemove ? (
            <button
              className="chip"
              key={id}
              aria-label={'Remove ' + label}
              onClick={() => onRemove(id)}
            >
              {label} −
            </button>
          ) : (
            <span key={id}>{label}</span>
          );
        })}
      </div>
    </section>
  );
}

export function RoleSections({
  script,
  add,
  read,
  remove,
}: {
  script: Script;
  add?: (team: SheetTeam) => void;
  read?: (id: string) => void;
  remove?: (id: string) => void;
}) {
  const chars = script.characterIds.flatMap((id) => findCharacter(id) ?? []);
  const missing = unsupportedIds(script);
  return sheetTeams.map((team) => {
    const roles = chars.filter((c) => c.team === team);
    if (!roles.length && !add) return null;
    const label = add ? (
      <RoleCount team={team} count={roles.length} />
    ) : (
      <span>
        {sheetLabels[team]} ({roles.length})
      </span>
    );
    return (
      <section className="role-group" key={team}>
        <h2>
          {add ? (
            <button onClick={() => add(team)} aria-label={'Add ' + sheetLabels[team]}>
              {label}
              <span aria-hidden="true">+</span>
            </button>
          ) : (
            label
          )}
        </h2>
        <div className="folio-roles">
          {roles.map((c) => {
            const unsupported = missing.includes(c.id);
            const body = (
              <>
                <span aria-hidden="true">
                  <CharacterToken character={c} size="var(--role-size)" tight />
                </span>
                <span>
                  <strong>
                    {c.name}
                    {unsupported && <small className="unavailable"> · Unsupported</small>}
                  </strong>
                  <span className="folio-ability">{c.ability}</span>
                </span>
              </>
            );
            return (
              <div className="folio-role" key={c.id}>
                {read && !unsupported ? <button onClick={() => read(c.id)}>{body}</button> : body}
                {remove && !unsupported && (
                  <button
                    className="remove-role"
                    aria-label={'Remove ' + c.name}
                    onClick={() => remove(c.id)}
                  >
                    −
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>
    );
  });
}
