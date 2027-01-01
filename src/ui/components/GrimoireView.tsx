import { useState, type ReactNode } from 'react';
import { abilityUsed } from '../../engine/selectors/status';
import { useRedesign } from '../redesign';
import { DayTable } from './DayTable';
import { useGameStoryteller, useGameStorytellerName } from '../../app/storyteller';
import { getCharacter } from '../../data/characters';
import { gameScript } from '../../engine/setup/bootlegger';
import { publicJinxes, scriptExtras } from '../../engine/setup/jinxes';
import { JinxList } from './JinxList';
import { hiddenIdentities, fibbinUse } from '../../engine/selectors/storyteller';
import { playerMark } from '../../engine/day/note';
import { RichText } from './RichText';
import type { GameState, PlayerState } from '../../engine/model/state';
import type { PlayerId } from '../../engine/model/types';
import { seatedPlayers } from '../../engine/selectors/players';
import { CharacterToken } from './CharacterToken';
import { SeatCircle, type RingTone, type SeatGaps, type SeatView } from './SeatCircle';
import { grimoireSeat } from './grimoireSeat';

export type SeatExtras = Partial<
  Pick<SeatView, 'highlight' | 'disabled' | 'ring' | 'badge' | 'voteToken'>
>;

export interface LegendItem {
  tone: RingTone;
  label: string;
}

/**
 * The full grimoire, read-only: every character with its reminder tokens (and the red
 * herring), plus the bluffs. Used for the Storyteller's own look and for showing the Spy.
 */
export function GrimoireView({
  state,
  concealId,
  bluffs = 'show',
  onShowBluffs,
  onPlayerTap,
  seat,
  gaps,
  legend,
  storytellerName,
  showRoles = false,
  showGoals = false,
  centre,
  readyShots,
  nightTable = false,
  setupPrompt,
}: {
  state: GameState;
  centre?: ReactNode;
  setupPrompt?: ReactNode;
  nightTable?: boolean;
  readyShots?: readonly PlayerId[];
  /** Private Storyteller circles only. Keep personal goals out of player handoffs. */
  showGoals?: boolean;
  /** A Spy playing with Tor sees the other seats but no label or reminders on their own. */
  concealId?: PlayerId;
  /** Names each character under its player, as a real token does, for reading them out. */
  showRoles?: boolean;
  /** Whose name goes in the Storyteller's place (default: this game's Storyteller). */
  storytellerName?: string;
  /** "none" leaves the bluffs out (e.g. when just picking a player, or by day). */
  bluffs?: 'show' | 'none';
  /**
   * A button to show the Demon their bluffs again, if they ask: on a screen of their own, so the
   * grimoire isn't on show while the Demon looks.
   */
  onShowBluffs?: () => void;
  onPlayerTap?: (playerId: PlayerId) => void;
  /** Per-player extras: selected, greyed out (not a valid pick), or pointed out with a colour. */
  seat?: (player: PlayerState) => SeatExtras;
  /** Dotted spaces between seats, for choosing where a new player sits. */
  gaps?: SeatGaps;
  /** What the coloured outlines mean. */
  legend?: ReadonlyArray<LegendItem>;
}) {
  const setup =
    useRedesign() && state.phase.kind === 'setup' && !concealId && !centre && !nightTable;
  const players = seatedPlayers(state);
  const storyteller = useGameStoryteller(state);
  const gameStoryteller = useGameStorytellerName(state);
  /** A Fabled or Loric tapped for its ability. */
  const [info, setInfo] = useState<string | null>(null);
  const script = gameScript(state);
  const extras = scriptExtras(script, state.storytellerCharacters);
  const infoDef = info && extras.includes(info) ? getCharacter(info) : null;
  const spent = fibbinUse(state);
  const rules = extras.length > 0 && (
    <div className="storyteller-characters">
      {extras.map((id) => (
        <button
          key={id}
          type="button"
          className={`storyteller-character${info === id ? ' selected' : ''}${id === 'fibbin' && spent ? ' spent' : ''}`}
          onClick={() => setInfo(info === id ? null : id)}
          aria-label={
            id === 'fibbin' && spent
              ? 'Fibbin used (tap for details)'
              : `${getCharacter(id).name} (tap for its ability)`
          }
        >
          <CharacterToken character={getCharacter(id)} size="100%" />
        </button>
      ))}
    </div>
  );

  const seats: SeatView[] = players.map((p, i) => {
    if (p.id === concealId) return { key: p.id, name: p.name, seatNumber: i + 1 };
    const view = { ...grimoireSeat(p, i, state, showGoals), ...seat?.(p) };
    if (centre) {
      const reminders = [...(view.reminders ?? [])];
      if (p.characterId === 'virgin')
        reminders.push({
          key: 'virgin-status',
          label: abilityUsed(state, p.id, 'virgin') ? 'Spent' : 'Unused',
          characterId: 'virgin',
        });
      if (readyShots?.includes(p.id))
        reminders.push({ key: 'shot', label: 'Shot ready', characterId: 'slayer' });
      view.reminders = reminders;
    }
    return view;
  });
  // One ribbon is visible in full. On the private tables its source is also
  // available by tapping the seat. Night pickers reserve that tap for choosing.
  const seatDetails = showGoals && !!onPlayerTap;
  const showList =
    (centre || nightTable || setup) &&
    seats.some((s) => (s.reminders?.length ?? 0) > (seatDetails || setup ? 1 : 0));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, width: '100%' }}>
      {(centre || nightTable) && !gaps && !showRoles ? (
        <div className={nightTable ? 'day-layout night-table' : undefined}>
          <DayTable
            storytellerSlot={state.storytellerSlot}
            storytellerName={storytellerName ?? gameStoryteller}
            portrait={
              !storytellerName && storyteller?.photo ? (
                <img className="face" src={storyteller.photo} alt="" />
              ) : undefined
            }
            seats={seats}
            choose={onPlayerTap ? (i) => onPlayerTap(players[i]!.id) : undefined}
          >
            {centre}
          </DayTable>
        </div>
      ) : (
        <SeatCircle
          setupHost={setup ? { photo: storyteller?.photo ?? null } : undefined}
          storytellerSlot={state.storytellerSlot}
          storytellerName={storytellerName ?? gameStoryteller}
          showRoles={showRoles}
          seats={seats}
          compactReminders={!!centre || setup}
          {...(onPlayerTap && { onSeatTap: (i: number) => onPlayerTap(players[i]!.id) })}
          {...(gaps && { gaps })}
        >
          {centre ?? setupPrompt ?? rules}
        </SeatCircle>
      )}
      {(centre || nightTable || setupPrompt) && rules && (
        <details className="day-extras" open>
          <summary>Fabled &amp; Loric · {extras.length}</summary>
          {rules}
        </details>
      )}
      {showList && (
        <details className="all-day-marks">
          <summary>Seat reminders</summary>
          {seats.map((s) =>
            s.reminders?.length ? (
              <p key={s.key}>
                <strong>{s.name}</strong> ·{' '}
                {s.reminders
                  .map((r) => r.label + ' (' + getCharacter(r.characterId).name + ')')
                  .join(', ')}
              </p>
            ) : null,
          )}
        </details>
      )}
      {infoDef && (
        <div className="card row" style={{ alignItems: 'flex-start', gap: 10 }}>
          <CharacterToken character={infoDef} size={40} />
          <div className="grow" style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <strong>
              {infoDef.name}{' '}
              <span className="muted" style={{ fontWeight: 400 }}>
                ({infoDef.team === 'loric' ? 'Loric' : 'Fabled'})
              </span>
            </strong>
            {infoDef.id === 'stormcatcher' && state.stormCatcher && (
              <strong>Favours the {getCharacter(state.stormCatcher).name}</strong>
            )}
            {infoDef.id === 'fibbin' && spent ? (
              <span>
                <RichText
                  state={state}
                  text={`Used on ${playerMark(spent.playerId)}${spent.phase.kind === 'night' ? ` on night ${spent.phase.night}` : spent.phase.kind === 'day' ? ` on day ${spent.phase.day}` : ''}. The Fibbin is spent.`}
                />
              </span>
            ) : infoDef.id === 'djinn' ? (
              <JinxList pairs={publicJinxes(script)} />
            ) : (
              <span style={{ fontSize: '0.9rem' }}>{infoDef.ability}</span>
            )}
          </div>
          <button className="icon-button" onClick={() => setInfo(null)} aria-label="Close">
            ✕
          </button>
        </div>
      )}
      {legend && legend.length > 0 && (
        <div className="legend">
          {legend.map((item) => (
            <span key={`${item.tone}-${item.label}`}>
              <i className={`ring-dot ring-${item.tone}`} />
              {item.label}
            </span>
          ))}
        </div>
      )}
      {!hiddenIdentities(state) && state.bluffs.length > 0 && onShowBluffs && (
        <button onClick={onShowBluffs}>Show the Demon bluffs (if the Demon asks)</button>
      )}
      {!hiddenIdentities(state) && state.bluffs.length > 0 && bluffs === 'show' && (
        <div>
          <div className="section-title">Demon bluffs</div>
          <div className="row" style={{ justifyContent: 'center' }}>
            {state.bluffs.map((id) => (
              <CharacterToken key={id} character={getCharacter(id)} size={52} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
