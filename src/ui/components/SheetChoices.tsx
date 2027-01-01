import type { ReactNode } from 'react';
import { getCharacter } from '../../data/characters';
import { sheetTeams, sheetLabels } from '../../engine/setup/sheets';
import type { TeamCounts, bagCountGuide } from '../../engine/setup/counts';
import { Icon } from './LineIcon';
import { Abilities, Art } from './GuideControls';
type Team = (typeof sheetTeams)[number];
export function TokenChoice({
  id,
  abilities,
  selected,
  onClick,
  disabled = false,
  quantity = 1,
  note,
  label,
}: {
  id: string;
  abilities: boolean;
  selected: boolean;
  onClick: () => void;
  disabled?: boolean;
  quantity?: number;
  note?: string | undefined;
  label?: string;
}) {
  const c = getCharacter(id);
  return (
    <button aria-label={label} disabled={disabled} aria-pressed={selected} onClick={onClick}>
      <Art id={id} />
      <span>
        {c.name}
        {quantity > 1 ? ' ×' + quantity : ''}
        {note && <small>{note}</small>}
        {abilities && <small>{c.ability}</small>}
      </span>
      {selected && (
        <i>
          <Icon name="check" size={13} />
        </i>
      )}
    </button>
  );
}

export interface BagTargets {
  counts: TeamCounts;
  guide: ReturnType<typeof bagCountGuide> | null;
}
export function TeamTarget({ team: t, counts, guide }: BagTargets & { team: Team }) {
  const wanted = guide?.expected?.[t];
  return (
    <strong className={wanted !== undefined && counts[t] > wanted ? 'evil' : ''}>
      {counts[t]} <span>/ {wanted ?? '–'}</span>
      {guide && wanted !== undefined && wanted !== guide.base[t] && (
        <em>
          {wanted > guide.base[t] ? '+' : ''}
          {wanted - guide.base[t]}
        </em>
      )}
    </strong>
  );
}
export function TeamRule({
  team,
  sheetAction,
  target,
  count,
  abilities,
  change,
}: {
  team: Team;
  sheetAction?: ReactNode;
  target?: ReactNode;
  count: number;
  abilities: boolean;
  change: ((show: boolean) => void) | undefined;
}) {
  return (
    <div className="team-rule">
      <h3 tabIndex={target ? -1 : undefined}>
        {sheetLabels[team]} {target ? target : <span>({count})</span>}
      </h3>
      {team === sheetTeams[0] && sheetAction}
      {team === sheetTeams[0] && change && <Abilities show={abilities} change={change} />}
    </div>
  );
}
