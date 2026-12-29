import type { ReactNode } from 'react';
import { getCharacter } from '../data/characters';
import type { Script } from '../data/scripts';
import { sheetLabels, sheetTeams } from '../engine/setup/sheets';
import { Art } from './People';
import { Icon } from './Art';

type Team = (typeof sheetTeams)[number];

export function Abilities({ show, change }: { show: boolean; change: (value: boolean) => void }) {
  return (
    <button className="abilities" aria-pressed={show} onClick={() => change(!show)}>
      <Icon name="book" size={17} />
      {show ? 'Hide' : 'Show'} abilities
    </button>
  );
}

// The public sheet never receives a bag. Only the builder can select characters.
export function Sheet({
  script,
  abilities,
  selection,
}: {
  script: Script;
  abilities: boolean;
  selection?: { bag: string[]; toggle: (id: string) => void; target: (team: Team) => ReactNode };
}) {
  const characters = script.characterIds.map(getCharacter);
  return (
    <div className={'sheet ' + (selection ? 'selectable' : 'public-sheet')}>
      {sheetTeams.map((team) => {
        const roles = characters.filter((c) => c.team === team);
        return (
          <section data-team={team} key={team}>
            <h3>
              {sheetLabels[team]}{' '}
              {selection ? selection.target(team) : <span>({roles.length})</span>}
            </h3>
            {roles.length === 0 ? (
              <p className="subtle">None on this script</p>
            ) : (
              <div className={abilities ? 'role-list' : 'tokens'}>
                {roles.map((c) => {
                  const content = (
                    <>
                      <Art id={c.id} />
                      <span>
                        {c.name}
                        {abilities && <small>{c.ability}</small>}
                      </span>
                    </>
                  );
                  if (!selection) return <div key={c.id}>{content}</div>;
                  const picked = selection.bag.includes(c.id);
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
