import { useRef, useState } from 'react';
import { useCanUndo, useGameStore } from '../../../app/gameStore';
import { useNavigation } from '../../../app/navigation';
import { dayActors } from '../../../engine/day/actions';
import type { DeathCause, GameState } from '../../../engine/model/state';
import type { PlayerId } from '../../../engine/model/types';
import { votesToPutOnBlock } from '../../../engine/day/votes';
import { mayorWin } from '../../../engine/resolution/wins';
import { aliveCount, deathsDuring } from '../../../engine/selectors/life';
import { GrimoireView } from '../../components/GrimoireView';
import { Sheet } from '../../components/Sheet';
import { useGame } from '../../useGame';
import { StorytellerCharactersPicker } from '../game/StorytellerCharactersPicker';
import { WinCard } from '../game/WinCard';
import { DayNotesCard } from './DayNotesCard';
import { DaySeatSheet } from './DaySeatSheet';
import { DayTimerPanel } from './DayTimerPanel';
import { ProposalView } from './ProposalView';
import { SpeechTimerPanel } from './SpeechTimerPanel';
import { TravellerJoinSheet } from './TravellerJoinSheet';
import { pickPrompt, preview, type ActionStart } from './dayActions';

/**
 * The day: timers, things to watch, the grimoire, and recording what happens (executions,
 * deaths, the Slayer, the Virgin, Travellers). Tap a player for what could happen to them, or
 * an action button and then the player. Either way a pop-up shows the outcome to confirm.
 * Nominations and votes themselves aren't tracked.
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
  const [fabled, setFabled] = useState(false);
  const grimoireRef = useRef<HTMLDivElement>(null);
  const dawnSeq =
    events?.findLast((e) => e.event.type === 'DawnReached' && e.event.night === day)?.seq ?? 0;

  // An action button was pressed: now pick the player on the grimoire.
  const picking = action !== null && !action.playerId;
  const startAction = (start: ActionStart) => {
    setSeat(null);
    setAction(start);
    grimoireRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  const done = () => {
    setAction(null);
    setSeat(null);
  };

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
      <p className="vote-line">
        {aliveCount(state, { travellers: true })} alive:{' '}
        <strong>{votesToPutOnBlock(state)} votes</strong> to put someone on the block. After that,
        the same count ties (no execution) and more replaces them.
      </p>
      <SpeechTimerPanel />
      <DayNotesCard state={state} />

      <div ref={grimoireRef} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {picking && (
          <div className="pick-banner">
            <span className="grow">{pickPrompt(state, action)} Tap them.</span>
            <button onClick={() => setAction(null)}>Cancel</button>
          </div>
        )}
        <GrimoireView
          state={state}
          bluffs={picking ? 'none' : 'toggle'}
          onPlayerTap={(id) => (picking ? setAction({ ...action, playerId: id }) : setSeat(id))}
          seat={(p) =>
            picking
              ? { disabled: Boolean(preview(state, action, p.id).blocked) }
              : { highlight: p.id === seat || p.id === action?.playerId }
          }
        />
        {!picking && (
          <p className="muted" style={{ margin: 0, fontSize: '0.85rem', textAlign: 'center' }}>
            Tap a player to record what happened to them.
          </p>
        )}
      </div>
      <DayActions
        state={state}
        day={day}
        onAction={startAction}
        onJoin={() => setJoining(true)}
        onFabled={() => setFabled(true)}
      />
      <EndDay state={state} day={day} />

      {action?.playerId && (
        <Sheet label="What happens" onClose={done}>
          <ProposalView
            start={action}
            playerId={action.playerId}
            // Back to the player's options if they were tapped first, else to picking again.
            onBack={() => (seat ? setAction(null) : setAction({ ...action, playerId: undefined }))}
            onDone={done}
          />
        </Sheet>
      )}
      {seat && !action && (
        <Sheet label={state.players[seat]?.name ?? 'Player'} onClose={() => setSeat(null)}>
          <DaySeatSheet playerId={seat} onAction={setAction} onClose={() => setSeat(null)} />
        </Sheet>
      )}
      {joining && <TravellerJoinSheet onClose={() => setJoining(false)} />}
      {fabled && <StorytellerCharactersPicker onClose={() => setFabled(false)} />}
    </main>
  );
}

function DayActions({
  state,
  day,
  onAction,
  onJoin,
  onFabled,
}: {
  state: GameState;
  day: number;
  onAction: (start: ActionStart) => void;
  onJoin: () => void;
  onFabled: () => void;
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
        <button onClick={onFabled}>Fabled &amp; Loric</button>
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

/** Ends the day. If the Mayor wins at dusk (3 alive, no execution), that ends the game. */
function EndDay({ state, day }: { state: GameState; day: number }) {
  const { dispatch } = useGame();
  const win = mayorWin(state, day);
  if (win) {
    return (
      <>
        <p className="notice warning">Ending the day now means good wins: {win.reason}</p>
        <button className="primary" onClick={() => dispatch({ type: 'GameEnded', ...win })}>
          End the day: good wins (Mayor)
        </button>
      </>
    );
  }
  return (
    <button className="primary" onClick={() => dispatch({ type: 'NightStarted', night: day + 1 })}>
      End the day: start night {day + 1}
    </button>
  );
}
