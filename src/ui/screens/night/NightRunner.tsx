import { useEffect, useMemo, useState } from 'react';
import { useCanUndo, useGameStore } from '../../../app/gameStore';
import { newId } from '../../../app/ids';
import { useNavigation } from '../../../app/navigation';
import { runnerFor, useRunnerStore } from '../../../app/nightRunner';
import { getCharacter } from '../../../data/characters';
import { nightBehaviour } from '../../../engine/characters/registry';
import { nightContext, stepNotices } from '../../../engine/night/brief';
import { buildNightPlan, currentStep, stepTitle } from '../../../engine/night/plan';
import { GrimoireView } from '../../components/GrimoireView';
import { useWakeLock } from '../../hooks/useWakeLock';
import { useGame } from '../../useGame';
import { HandBack } from './PlayerMode';
import { PhoneHolders } from './phoneHolders';
import { LeaveView } from './LeaveView';
import { WakeBar } from './WakeBar';
import { PlayerStage } from './PlayerStage';
import { StepBrief } from './StepBrief';
import { StepResultView } from './StepResult';
import type { StepEnv } from './stepEnv';

export function NightRunner({ gameId, night }: { gameId: string; night: number }) {
  const { state, script, dispatch } = useGame();
  const undo = useGameStore((s) => s.undo);
  const canUndo = useCanUndo();
  const reset = useNavigation((s) => s.reset);
  const navigate = useNavigation((s) => s.navigate);
  const setLocked = useNavigation((s) => s.setLocked);
  const stored = useRunnerStore((s) => s.runner);
  const update = useRunnerStore((s) => s.update);
  const [showGrimoire, setShowGrimoire] = useState(false);
  /** A player tapped in the night's grimoire: they have to leave the game. */
  const [leaving, setLeaving] = useState<string | null>(null);

  const plan = useMemo(() => buildNightPlan(state, script, night), [state, script, night]);
  const step = currentStep(state, plan, night) ?? plan[plan.length - 1]!;
  const runner = runnerFor(stored, gameId, night, step.id);
  const locked = runner.stage === 'player' || runner.stage === 'handback';

  useWakeLock(true);
  useEffect(() => {
    setLocked(locked);
  }, [locked, setLocked]);
  useEffect(() => () => setLocked(false), [setLocked]);

  const actor = step.actorIds[0] ? state.players[step.actorIds[0]] : undefined;
  const env: StepEnv = {
    state,
    night,
    step,
    runner,
    behaviour: step.characterId ? nightBehaviour(step.characterId, night) : undefined,
    ctx: actor && step.kind === 'character' ? nightContext(state, night, actor, newId) : undefined,
    set: (patch) => update({ ...runner, ...patch }),
    complete: (result, effects = [], then = []) => {
      // If this is undone, the step reopens at its brief (not mid-way, on the player screen).
      update({ ...runner, stage: 'brief', view: 'prompt' });
      dispatch(...effects, { type: 'NightStepCompleted', night, stepId: step.id, result }, ...then);
      window.scrollTo(0, 0);
    },
  };

  if (runner.stage === 'player') {
    return (
      <PhoneHolders.Provider value={step.actorIds.flatMap((id) => state.players[id] ?? [])}>
        <PlayerStage env={env} />
      </PhoneHolders.Provider>
    );
  }
  if (runner.stage === 'handback') {
    const names = runner.choices.map((id) => state.players[id]?.name).filter(Boolean);
    const picked = runner.picked ? [`the ${getCharacter(runner.picked).name}`] : [];
    const chose = runner.declined ? ['nothing tonight'] : [...names, ...picked];
    return (
      <HandBack
        onUnlock={() => env.set({ stage: 'result' })}
        {...(chose.length > 0 && { chose: `Chose ${chose.join(' and ')}` })}
      />
    );
  }

  const index = plan.findIndex((s) => s.id === step.id);

  return (
    <main className="screen">
      <header className="screen-header">
        <button className="back-button" onClick={() => reset({ name: 'home' })} aria-label="Home">
          ‹
        </button>
        <div className="grow">
          <div className="muted" style={{ fontSize: '0.85rem' }}>
            Night {night} · step {index + 1} of {plan.length}
          </div>
          <h1 style={{ fontSize: '1.4rem' }}>{stepTitle(step)}</h1>
        </div>
        <button onClick={() => setShowGrimoire(true)}>Grimoire</button>
        <button
          className="icon-button info-button"
          onClick={() => navigate({ name: 'guide', open: 'words', scriptId: state.scriptId })}
          aria-label="Storyteller’s guide"
        >
          ⓘ
        </button>
        <button onClick={undo} disabled={!canUndo} style={{ opacity: canUndo ? 1 : 0.4 }}>
          Undo
        </button>
      </header>
      <div className="progress-bar" aria-hidden="true">
        <span style={{ width: `${(index / Math.max(1, plan.length - 1)) * 100}%` }} />
      </div>
      {/* Who to go to (not for a Demon the Exorcist put to sleep: nobody wakes). */}
      {!step.asleep && <WakeBar state={state} playerIds={step.actorIds} />}

      {runner.stage === 'brief' ? (
        <StepBrief env={env} notices={stepNotices(state, step, night, newId)} />
      ) : (
        <StepResultView env={env} />
      )}

      {showGrimoire && (
        <div className="overlay" role="dialog" aria-modal="true" aria-label="Grimoire">
          <div className="overlay-header">
            <div className="grow" style={{ fontWeight: 600 }}>
              Grimoire
            </div>
            <button
              className="icon-button"
              onClick={() => {
                setShowGrimoire(false);
                setLeaving(null);
              }}
              aria-label="Close"
            >
              ✕
            </button>
          </div>
          <div className="overlay-body">
            {leaving ? (
              <LeaveView
                playerId={leaving}
                onDone={() => {
                  setLeaving(null);
                  setShowGrimoire(false);
                }}
              />
            ) : (
              <>
                <GrimoireView
                  state={state}
                  onPlayerTap={(id) => state.players[id]?.alive && setLeaving(id)}
                />
                <p className="muted" style={{ textAlign: 'center', fontSize: '0.85rem' }}>
                  Someone has to leave? Tap them.
                </p>
              </>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
