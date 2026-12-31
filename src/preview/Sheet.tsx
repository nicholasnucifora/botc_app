import type { ReactNode } from 'react';
import { getCharacter } from '../data/characters';
import type { Script } from '../data/scripts';
import { sheetTeams } from '../engine/setup/sheets';
import { Art } from './People';
import { TokenChoice, TeamRule } from '../ui/components/SheetChoices';

type Team = (typeof sheetTeams)[number];

import { Abilities } from '../ui/components/GuideControls';
export { Abilities };
export { TokenChoice };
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
    <div className={'sheet script-sheet ' + (selection ? 'selectable' : 'public-sheet')}>
      {sheetTeams.map((team) => {
        const roles = characters.filter((c) => c.team === team);
        return (
          <section data-team={team} key={team}>
            <TeamRule
              team={team}
              target={selection?.target(team)}
              count={roles.length}
              abilities={abilities}
              change={change}
            />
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
                  return (
                    <TokenChoice
                      key={c.id}
                      id={c.id}
                      abilities={abilities}
                      quantity={quantity}
                      selected={quantity > 0}
                      onClick={() => selection.toggle(c.id)}
                    />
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
