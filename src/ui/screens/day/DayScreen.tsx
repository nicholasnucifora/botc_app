import { useEffect, useRef, useState } from 'react';
import { useCanUndo, useGameStore } from '../../../app/gameStore';
import { useNavigation } from '../../../app/navigation';
import { dayActors } from '../../../engine/day/actions';
import type { DeathCause, GameState } from '../../../engine/model/state';
import type { PlayerId } from '../../../engine/model/types';
import { votesToPutOnBlock } from '../../../engine/day/votes';
import { duskWin } from '../../../engine/resolution/wins';
import { aliveCount, deathsDuring } from '../../../engine/selectors/life';
import { GameClock } from '../../components/GameClock';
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
import { TownSquare } from './TownSquare';
import { TravellerJoinSheet } from './TravellerJoinSheet';
import { pickPrompt, preview, type ActionStart } from './dayActions';
import { dayToolsOnScript, realUsers, DAY_TOOLS, type DayTool } from './dayAbilities';
import { ArtistSheet, DayFlagsCard, JugglerSheet, SavantSheet } from './SnvDayTools';

/** A Townsfolk's day ability being used (shown in a pop-up). */
type Tool = { kind: DayTool; playerId: PlayerId };

/**
 * The day: timers, things to watch, the grimoire, and recording what happens (executions,
 * deaths, the Slayer, the Virgin, Travellers). Tap a player for what could happen to them, or
 * an action button and then the player. Either way a pop-up shows the outcome to confirm.
 * Nominations and votes themselves aren't tracked.
 *
 * The phone doubles as the table's timer, so the grimoire starts hidden: just names and who is
 * dead. Anything that could give away a character (tokens, notes, role buttons, win warnings)
 * only shows once the Storyteller reveals it, and hides again when the screen turns off.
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
  const [tool, setTool] = useState<Tool | null>(null);
  /** A day ability's button was pressed: now pick who is using (or bluffing) it. */
  const [toolPick, setToolPick] = useState<DayTool | null>(null);
  const pickTool = (kind: DayTool) => {
    setTool(null);
    setSeat(null);
    setToolPick(kind);
    grimoireRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  const grimoireRef = useRef<HTMLDivElement>(null);
  const [revealed, setRevealed] = useState(false);
  const hide = () => {
    setRevealed(false);
    setSeat(null);
    setAction(null);
    setTool(null);
    setToolPick(null);
  };
  // Phone locked or app in the background: hide the grimoire again.
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) {
        setRevealed(false);
        setSeat(null);
        setAction(null);
        setTool(null);
        setToolPick(null);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);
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
    // Room at the bottom so the floating Hide button never covers "End the day".
    <main className="screen" style={revealed ? { paddingBottom: 88 } : undefined}>
      <header className="screen-header">
        <button className="back-button" onClick={() => reset({ name: 'home' })} aria-label="Home">
          ‹
        </button>
        <div className="grow">
          <h1>Day {day}</h1>
          <GameClock />
        </div>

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
      {!revealed && (
        <>
          <section className="card hidden-grimoire">
            <span className="grow">Grimoire hidden: safe to leave on the table as a timer.</span>
            <button className="primary" onClick={() => setRevealed(true)}>
              Show grimoire
            </button>
          </section>
          <TownSquare
            state={state}
            onPlayerTap={(id) => {
              setRevealed(true);
              setSeat(id);
            }}
          />
          <EndDay state={state} day={day} hidden onReveal={() => setRevealed(true)} />
        </>
      )}
      {revealed && (
        <>
          <section className="card shown-grimoire">
            <span className="grow">Grimoire shown: roles are visible.</span>
            <button className="primary" onClick={hide}>
              Hide grimoire
            </button>
          </section>
          <DayNotesCard state={state} />
          <DayFlagsCard state={state} day={day} />

          <div ref={grimoireRef} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {toolPick && (
              <div className="pick-banner">
                <span className="grow">
                  {DAY_TOOLS.find((t) => t.kind === toolPick)?.who} Tap them (bluffers too).
                </span>
                <button onClick={() => setToolPick(null)}>Cancel</button>
              </div>
            )}
            {picking && (
              <div className="pick-banner">
                <span className="grow">{pickPrompt(state, action)} Tap them.</span>
                <button onClick={() => setAction(null)}>Cancel</button>
              </div>
            )}
            <GrimoireView
              state={state}
              bluffs={picking ? 'none' : 'toggle'}
              onPlayerTap={(id) => {
                if (toolPick) {
                  setTool({ kind: toolPick, playerId: id });
                  setToolPick(null);
                } else if (picking) setAction({ ...action, playerId: id });
                else setSeat(id);
              }}
              seat={(p) =>
                toolPick
                  ? { disabled: !p.alive }
                  : picking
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
            onTool={setTool}
            onPickTool={pickTool}
          />
          <EndDay state={state} day={day} />
        </>
      )}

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
      {tool && state.players[tool.playerId] && (
        <Sheet label="Day ability" onClose={() => setTool(null)}>
          {tool.kind === 'savant' && (
            <SavantSheet
              savant={state.players[tool.playerId]!}
              onClose={() => setTool(null)}
              onSomeoneElse={() => pickTool('savant')}
            />
          )}
          {tool.kind === 'artist' && (
            <ArtistSheet
              artist={state.players[tool.playerId]!}
              onClose={() => setTool(null)}
              onSomeoneElse={() => pickTool('artist')}
            />
          )}
          {tool.kind === 'juggler' && (
            <JugglerSheet
              juggler={state.players[tool.playerId]!}
              onClose={() => setTool(null)}
              onSomeoneElse={() => pickTool('juggler')}
            />
          )}
        </Sheet>
      )}
      {revealed && (
        // Always in reach while roles are on screen, however far down the grimoire you are.
        <button className="primary hide-grimoire-fab" onClick={hide}>
          Hide grimoire
        </button>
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
  onTool,
  onPickTool,
}: {
  state: GameState;
  day: number;
  onAction: (start: ActionStart) => void;
  onJoin: () => void;
  onFabled: () => void;
  onTool: (tool: Tool) => void;
  onPickTool: (kind: DayTool) => void;
}) {
  const actors = dayActors(state);
  const today = deathsDuring(state, { kind: 'day', day });
  const name = (id: PlayerId) => state.players[id]?.name ?? '?';
  const summary = [
    ...state.executions
      .filter((e) => e.day === day && !e.died)
      .map((e) =>
        state.players[e.playerId]?.alive
          ? `${name(e.playerId)} executed (survived)`
          : `${name(e.playerId)} executed (already dead)`,
      ),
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
        {actors.cursed.length > 0 && (
          <button onClick={() => onAction({ kind: 'witch' })}>Cursed player nominated</button>
        )}
        {actors.moonchild && (
          <button onClick={() => onAction({ kind: 'moonchild', actorId: actors.moonchild!.id })}>
            Moonchild chooses ({actors.moonchild.name})
          </button>
        )}
        {actors.klutz && (
          <button onClick={() => onAction({ kind: 'klutz', actorId: actors.klutz!.id })}>
            Klutz chooses ({actors.klutz.name})
          </button>
        )}
        {dayToolsOnScript(state).map((t) => {
          // One real user: straight to them. Otherwise (or for a bluff) pick who on the circle.
          const real = realUsers(state, t.kind, day);
          const only = real.length === 1 ? real[0]! : null;
          return (
            <button
              key={t.kind}
              onClick={() =>
                only ? onTool({ kind: t.kind, playerId: only.id }) : onPickTool(t.kind)
              }
            >
              {t.label}
              {only ? ` (${only.name})` : ''}
            </button>
          );
        })}
        <button onClick={() => onAction({ kind: 'death' })}>Someone died</button>
        <button onClick={() => onAction({ kind: 'leave' })}>Someone left</button>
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
  witch: 'died (cursed by the Witch)',
  assassin: 'died',
  left: 'left the game',
  demon: 'died',
  other: 'died',
};

/**
 * Ends the day. If someone wins at dusk (the Vortox with no execution, or the Mayor with 3
 * alive), that ends the game. While the grimoire is hidden the button gives nothing away: if a
 * win is waiting, it shows the grimoire (and the warning) instead.
 */
function EndDay({
  state,
  day,
  hidden = false,
  onReveal,
}: {
  state: GameState;
  day: number;
  hidden?: boolean;
  onReveal?: () => void;
}) {
  const { dispatch } = useGame();
  const win = duskWin(state, day);
  if (hidden) {
    return (
      <button
        className="primary"
        onClick={() => (win ? onReveal?.() : dispatch({ type: 'NightStarted', night: day + 1 }))}
      >
        End the day
      </button>
    );
  }
  if (win) {
    return (
      <>
        <p className="notice warning">
          Ending the day now means {win.winner} wins: {win.reason}
        </p>
        <button className="primary" onClick={() => dispatch({ type: 'GameEnded', ...win })}>
          End the day: {win.winner} wins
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
