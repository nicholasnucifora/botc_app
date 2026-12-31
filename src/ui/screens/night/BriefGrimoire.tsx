import { useRedesign } from '../../redesign';
import { newId } from '../../../app/ids';
import type { GameState } from '../../../engine/model/state';
import type { HighlightTone } from '../../../engine/night/behaviour';
import { stepHighlights } from '../../../engine/night/brief';
import { stepBehaviour, type NightStep } from '../../../engine/night/plan';
import { GrimoireView, type LegendItem } from '../../components/GrimoireView';

/**
 * The grimoire in the Storyteller's brief: whoever is being woken is outlined in gold, and
 * anyone relevant to the step in another colour (the Empath's neighbours, the Demon and red
 * herring for the Fortune Teller, ...), so it can be read at a glance.
 */
export function BriefGrimoire({
  state,
  step,
  night,
  full,
  selected,
  onPlayerTap,
  canPick,
}: {
  state: GameState;
  step: NightStep;
  night: number;
  /** Players the Storyteller has picked here (the Sage's 2). */
  full?: boolean;
  selected?: readonly string[];
  onPlayerTap?: (playerId: string) => void;
  /** Who may be picked (the rest are greyed out). */
  canPick?: (playerId: string) => boolean;
}) {
  const modern = useRedesign();
  if (full && !modern)
    return <GrimoireView state={state} showGoals {...(onPlayerTap && { onPlayerTap })} />;
  const highlights = stepHighlights(state, step, night, newId);
  const actors = new Set(step.actorIds);
  const tones = new Map<string, HighlightTone>();
  for (const h of highlights) if (!tones.has(h.playerId)) tones.set(h.playerId, h.tone);

  // Steps you decide without waking anyone (the Barista's): whose step it is.
  const awake =
    !step.asleep && !(step.kind === 'character' && stepBehaviour(step, night)?.kind === 'decide');
  const actorLabel =
    step.kind === 'travellerinfo' && actors.size > 1
      ? 'Wake separately'
      : awake
        ? 'Awake now'
        : 'Their step';
  const legend: LegendItem[] = actors.size > 0 ? [{ tone: 'actor', label: actorLabel }] : [];
  for (const h of highlights) {
    if (actors.has(h.playerId)) continue;
    if (!legend.some((l) => l.tone === h.tone && l.label === h.label)) {
      legend.push({ tone: h.tone, label: h.label });
    }
  }

  return (
    <GrimoireView
      state={state}
      nightTable={modern}
      bluffs={full ? 'show' : 'none'}
      showGoals={!!full}
      seat={(p) => {
        const ring = actors.has(p.id) ? 'actor' : tones.get(p.id);
        return {
          ...(ring && { ring }),
          ...(selected?.includes(p.id) && { highlight: true }),
          ...(canPick && !canPick(p.id) && { disabled: true }),
        };
      }}
      legend={legend}
      {...(onPlayerTap && { onPlayerTap })}
    />
  );
}
