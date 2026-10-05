import { useState } from 'react';
import { useCanUndo, useGameStore } from '../../../app/gameStore';
import { useNavigation } from '../../../app/navigation';
import { dayActors } from '../../../engine/day/actions';
import type { DeathCause, GameState } from '../../../engine/model/state';
import type { PlayerId } from '../../../engine/model/types';
import { mayorWin } from '../../../engine/resolution/wins';
import { aliveCount, deathsDuring } from '../../../engine/selectors/life';
import { GrimoireView } from '../../components/GrimoireView';
import { useGame } from '../../useGame';
import { WinCard } from '../game/WinCard';
import { DayActionSheet, type ActionStart } from './DayActionSheet';
import { DayNotesCard } from './DayNotesCard';
import { DaySeatSheet } from './DaySeatSheet';
import { DayTimerPanel } from './DayTimerPanel';
import { SpeechTimerPanel } from './SpeechTimerPanel';
import { TravellerJoinSheet } from './TravellerJoinSheet';

/**
 * The day: timers, things to watch, the grimoire, and recording what happens (executions,
 * deaths, the Slayer, the Virgin, Travellers). Nominations and votes themselves aren't tracked.
 */
export function DayScreen({ day }: { day: number }) {
  const { state } = useGame();
  const events = useGameStore((s) => s.game?.events);
  const undo = useGameStore((s) => s.undo);
  const canUndo = useCanUndo();
  const reset = useNavigation((s) => s.reset);
  const [seat, setSeat] = useState<PlayerId | null>(null);
  const [action, setAction] = useState<ActionStart | null>(null);
  const [joining, setJoining] = useState(false);
  const dawnSeq =
    events?.findLast((e) => e.event.type === 'DawnReached' && e.event.night === day)?.seq ?? 0;

  return (
    <main className="screen">
      <header className="screen-header">
        <button className="back-button" onClick={() => reset({ name: 'home' })} aria-label="Home">
          ‹
        </button>
        <h1 className="grow">Day {day}</h1>
        <button onClick={undo} disabled={!canUndo} style={{ opacity: canUndo ? 1 : 0.4 }}>
          Undo
        </button>
      </header>
      <WinCard />
      <DayTimerPanel
        gameId={state.id}
        day={day}
        dawnSeq={dawnSeq}
        alive={aliveCount(state, { travellers: true })}
      />
      <SpeechTimerPanel />
      <DayNotesCard state={state} />
      <GrimoireView state={state} bluffs="toggle" onPlayerTap={setSeat} />
      <p className="muted" style={{ margin: 0, fontSize: '0.85rem', textAlign: 'center' }}>
        Tap a player to record what happened to them.
      </p>
      <DayActions state={state} day={day} onAction={setAction} onJoin={() => setJoining(true)} />
      <EndDay state={state} day={day} />

      {seat && !action && (
        <DaySeatSheet playerId={seat} onAction={setAction} onClose={() => setSeat(null)} />
      )}
      {action && (
        <DayActionSheet
          start={action}
          onClose={() => {
            setAction(null);
            setSeat(null);
          }}
        />
      )}
      {joining && <TravellerJoinSheet onClose={() => setJoining(false)} />}
    </main>
  );
}

function DayActions({
  state,
  day,
  onAction,
  onJoin,
}: {
  state: GameState;
  day: number;
  onAction: (start: ActionStart) => void;
  onJoin: () => void;
}) {
  const actors = dayActors(state);
  const today = deathsDuring(state, { kind: 'day', day });
  const name = (id: PlayerId) => state.players[id]?.name ?? '?';
  const summary = [
    actors.execution &&
      !actors.execution.died &&
      `${name(actors.execution.playerId)} executed (already dead)`,
    ...today.map((d) => `${name(d.playerId)} ${CAUSE[d.cause]}`),
  ].filter(Boolean);

  return (
    <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <strong>What happened today?</strong>
      {summary.length > 0 && (
        <span className="muted" style={{ fontSize: '0.9rem' }}>
          So far: {summary.join(' · ')}.
        </span>
      )}
      <div className="action-grid">
        <button
          onClick={() => onAction({ kind: 'execute' })}
          disabled={actors.execution !== undefined}
          style={{ opacity: actors.execution ? 0.5 : 1 }}
        >
          {actors.execution ? 'Executed today' : 'Execution'}
        </button>
        {actors.slayer && (
          <button onClick={() => onAction({ kind: 'slayer', actorId: actors.slayer!.id })}>
            Slayer shot ({actors.slayer.name})
          </button>
        )}
        {actors.virgin && (
          <button onClick={() => onAction({ kind: 'virgin', actorId: actors.virgin!.id })}>
            Virgin nominated ({actors.virgin.name})
          </button>
        )}
        {actors.gunslinger && (
          <button onClick={() => onAction({ kind: 'gunslinger', actorId: actors.gunslinger!.id })}>
            Gunslinger shot
          </button>
        )}
        {actors.travellers.length > 0 && (
          <button onClick={() => onAction({ kind: 'exile' })}>Exile</button>
        )}
        <button onClick={() => onAction({ kind: 'death' })}>Someone died</button>
        <button onClick={onJoin}>Traveller joins</button>
      </div>
    </section>
  );
}

const CAUSE: Record<DeathCause, string> = {
  execution: 'executed',
  exile: 'exiled',
  slayer: 'killed by the Slayer',
  gunslinger: 'shot by the Gunslinger',
  demon: 'died',
  other: 'died',
};

/** Ends the day. At dusk the Mayor may win (3 alive, no execution): that's asked first. */
function EndDay({ state, day }: { state: GameState; day: number }) {
  const { dispatch } = useGame();
  const [asking, setAsking] = useState(false);
  const win = mayorWin(state, day);
  const startNight = () => dispatch({ type: 'NightStarted', night: day + 1 });

  if (asking && win) {
    return (
      <>
        <WinCard win={win} />
        <button onClick={startNight}>Start night {day + 1} anyway</button>
        <button onClick={() => setAsking(false)}>Back to the day</button>
      </>
    );
  }
  return (
    <button className="primary" onClick={() => (win ? setAsking(true) : startNight())}>
      End the day: start night {day + 1}
    </button>
  );
}
