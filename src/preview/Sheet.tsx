import type { ReactNode } from 'react';
import { getCharacter } from '../data/characters';
import type { Script } from '../data/scripts';
import { sheetLabels, sheetTeams } from '../engine/setup/sheets';
import { Art } from './People';
import { Icon } from './Art';

type Team = (typeof sheetTeams)[number];

function Abilities({ show, change }: { show: boolean; change: (value: boolean) => void }) {
  return (
    <button
      className="abilities"
      aria-description="Applies to every team on this sheet"
      aria-pressed={show}
      onClick={() => change(!show)}
    >
      <Icon name="book" size={17} />
      {show ? 'Hide' : 'Show'} abilities
    </button>
  );
}

// The public sheet never receives a bag. Only the builder can select characters.
export function Sheet({
  script,
  abilities,
  change,
  selection,
}: {
  script: Script;
  abilities: boolean;
  change?: (show: boolean) => void;
  selection?: { bag: string[]; toggle: (id: string) => void; target: (team: Team) => ReactNode };
}) {
  const characters = script.characterIds.map(getCharacter);
  return (
    <div className={'sheet ' + (selection ? 'selectable' : 'public-sheet')}>
      {sheetTeams.map((team) => {
        const roles = characters.filter((c) => c.team === team);
        return (
          <section data-team={team} key={team}>
            <div className="team-rule">
              <h3 tabIndex={selection ? -1 : undefined}>
                {sheetLabels[team]}{' '}
                {selection ? selection.target(team) : <span>({roles.length})</span>}
              </h3>
              {team === sheetTeams[0] && change && <Abilities show={abilities} change={change} />}
            </div>
            {roles.length === 0 ? (
              <p className="subtle">None on this script</p>
            ) : (
              <div className={abilities ? 'role-list' : 'tokens'}>
                {roles.map((c) => {
                  const quantity = selection?.bag.filter((id) => id === c.id).length ?? 0;
                  const content = (
                    <>
                      <Art id={c.id} />
                      <span>
                        {c.name}
                        {quantity > 1 ? ' ×' + quantity : ''}
                        {abilities && <small>{c.ability}</small>}
                      </span>
                    </>
                  );
                  if (!selection) return <div key={c.id}>{content}</div>;
                  const picked = quantity > 0;
                  return (
                    <button key={c.id} aria-pressed={picked} onClick={() => selection.toggle(c.id)}>
                      {content}
                      {picked && (
                        <i>
                          <Icon name="check" size={13} />
                        </i>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
