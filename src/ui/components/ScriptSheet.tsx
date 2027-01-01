import type { ReactNode } from 'react';
import { getCharacter } from '../../data/characters';
import type { Script } from '../../data/scripts';
import { sheetTeams } from '../../engine/setup/sheets';
import { TokenChoice, TeamRule } from './SheetChoices';

type Team = (typeof sheetTeams)[number];

import { Art, Abilities } from './GuideControls';
export { Abilities };
export { TokenChoice };
// The public sheet never receives a bag. Only the builder can select characters.
export function Sheet({
  script,
  sheetAction,
  abilities,
  change,
  selection,
  read,
}: {
  script: Script;
  sheetAction?: ReactNode;
  abilities: boolean;
  change?: (show: boolean) => void;
  selection?: { bag: string[]; toggle: (id: string) => void; target: (team: Team) => ReactNode };
  read?: ((characterId: string) => void) | undefined;
}) {
  const characters = script.characterIds.map(getCharacter);
  return (
    <div className={'script-sheet ' + (selection ? 'selectable' : 'public-sheet')}>
      {sheetTeams.map((team) => {
        const roles = characters.filter((c) => c.team === team);
        return (
          <section data-team={team} key={team}>
            <TeamRule
              team={team}
              sheetAction={sheetAction}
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
                  if (!selection)
                    return read ? (
                      <button
                        key={c.id}
                        type="button"
                        aria-haspopup="dialog"
                        onClick={() => read(c.id)}
                      >
                        {content}
                      </button>
                    ) : (
                      <div key={c.id}>{content}</div>
                    );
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
