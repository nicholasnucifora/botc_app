import { Icon } from '../../components/LineIcon';
import { GameHeader } from '../../components/GameHeader';
import { useRedesign } from '../../redesign';
import { DesignSwitch } from '../../components/DesignSwitch';
import { useEffect, useState } from 'react';
import { useCanUndo, useGameStore } from '../../../app/gameStore';
import { NotOpened } from '../game/NotOpened';
import { useNavigation, type SetupStep } from '../../../app/navigation';
import type { GameState } from '../../../engine/model/state';
import { effectiveBag } from '../../../engine/setup/bag';
import type { SetupIssue, SetupSection } from '../../../engine/setup/issues';
import { travellersInBag } from '../../../engine/setup/travellers';
import { BagStep } from './BagStep';
import { GrimoireStep } from './GrimoireStep';
import { PrepStep } from './PrepStep';
import { ReviewStep } from './ReviewStep';
import { useSetup } from './useSetup';

const STEPS: ReadonlyArray<{ step: SetupStep; label: string; section?: SetupSection }> = [
  { step: 'bag', label: 'Characters', section: 'bag' },
  { step: 'grimoire', label: 'Grimoire', section: 'grimoire' },
  { step: 'prep', label: 'Night 1', section: 'prep' },
  { step: 'review', label: 'Review' },
];

/**
 * What's left to choose on the Characters step before going on, in order: who each Traveller's
 * for, the characters, then what's chosen with them (the Demon's bluffs and the red herring).
 */
function stillToChoose(state: GameState, issues: readonly SetupIssue[]): string | null {
  const needed = (topic: SetupIssue['topic']) =>
    issues.some((i) => i.section === 'bag' && i.severity === 'error' && i.topic === topic);
  if (needed('travellers')) {
    const unsaid = travellersInBag(state).filter((t) => !state.travellerPlans[t.id]);
    return unsaid.length === 1
      ? `First: who's the ${unsaid[0]!.name} for?`
      : 'First: who are the Travellers for?';
  }
  if (effectiveBag(state).characterIds.length < state.seats.length) {
    return 'Choose the characters first';
  }
  if (needed('stormcatcher')) return 'Name a character for Storm Catcher';
  if (needed('bluffs')) {
    return needed('fortuneteller')
      ? 'Choose the bluffs and red herring first'
      : 'Choose the Demon bluffs first';
  }
  return needed('fortuneteller') ? 'Choose the red herring first' : null;
}

/** Loads the game (e.g. after a reload), then shows the setup step. */
export function SetupScreen({ gameId, step }: { gameId: string; step: SetupStep }) {
  const loadedId = useGameStore((s) => s.state?.id);
  const open = useGameStore((s) => s.open);
  const reset = useNavigation((s) => s.reset);
  const [missing, setMissing] = useState<'missing' | 'unreadable' | null>(null);

  useEffect(() => {
    if (loadedId === gameId) return;
    let cancelled = false;
    void open(gameId).then((result) => {
      if (!cancelled && result !== 'opened') setMissing(result);
    });
    return () => {
      cancelled = true;
    };
  }, [gameId, loadedId, open]);

  if (missing) return <NotOpened why={missing} onHome={() => reset({ name: 'home' })} />;
  if (loadedId !== gameId) {
    return (
      <main className="screen">
        <p className="muted">Loading…</p>
      </main>
    );
  }
  return <SetupContent gameId={gameId} step={step} />;
}

function SetupContent({ gameId, step }: { gameId: string; step: SetupStep }) {
  const modern = useRedesign();
  const { state, script, issues } = useSetup();
  const saveError = useGameStore((s) => s.saveError);
  const undo = useGameStore((s) => s.undo);
  const canUndo = useCanUndo();
  const { replace, reset, navigate } = useNavigation();
  const index = STEPS.findIndex((s) => s.step === step);
  const toChoose = step === 'bag' ? stillToChoose(state, issues) : null;
  const goTo = (next: SetupStep) => {
    replace({ name: 'setup', gameId, step: next });
    window.scrollTo(0, 0);
  };

  const nextButton = index < STEPS.length - 1 && (
    <button
      className="primary"
      disabled={toChoose !== null}
      style={{ opacity: toChoose ? 0.5 : 1 }}
      onClick={() => goTo(STEPS[index + 1]!.step)}
    >
      {toChoose ?? `Next: ${STEPS[index + 1]!.label}`}
      {modern && !toChoose && <Icon name="arrow" size={17} />}
    </button>
  );

  return (
    <main
      className={
        modern
          ? `screen redesigned design-bag bag-layout${step === 'bag' ? '' : ' setup-flow'}`
          : 'screen'
      }
    >
      {modern ? (
        <GameHeader
          title="Game setup"
          script={
            <>
              {script.name}
              <span className="setup-size">{state.seats.length} players</span>
            </>
          }
          back={() => reset({ name: 'home' })}
          tools={<DesignSwitch />}
          info={() => navigate({ name: 'guide', scriptId: script.id })}
          undo={canUndo ? undo : undefined}
        />
      ) : (
        <header className="screen-header">
          <button className="back-button" onClick={() => reset({ name: 'home' })} aria-label="Home">
            ‹
          </button>
          <div className="grow">
            <h1 style={{ fontSize: '1.3rem' }}>{script.name}</h1>
            <div className="muted" style={{ fontSize: '0.85rem' }}>
              Game setup
            </div>
          </div>
          <DesignSwitch />
          <button
            className="icon-button info-button"
            onClick={() => navigate({ name: 'guide', scriptId: script.id })}
            aria-label="Storyteller’s guide"
          >
            ⓘ
          </button>
          <button onClick={undo} disabled={!canUndo} style={{ opacity: canUndo ? 1 : 0.4 }}>
            Undo
          </button>
        </header>
      )}

      {saveError && <p className="issue error">Couldn't save to this device: {saveError}</p>}

      <nav className="steps" aria-label="Setup steps">
        {STEPS.map((s) => {
          const hasError = issues.some((i) => i.section === s.section && i.severity === 'error');
          return (
            <button
              key={s.step}
              className={`step-tab${s.step === step ? ' active' : ''}${hasError && s.step !== step ? ' has-error' : ''}`}
              aria-current={s.step === step ? 'step' : undefined}
              onClick={() => goTo(s.step)}
            >
              {s.label}
            </button>
          );
        })}
      </nav>

      {step === 'bag' && <BagStep next={nextButton} />}
      {step === 'grimoire' && <GrimoireStep onNext={() => goTo('prep')} />}
      {step === 'prep' && <PrepStep />}
      {step === 'review' && <ReviewStep onGoTo={goTo} />}

      {/* The Characters step shows it when it's ready (there may be a question first), and the
          Grimoire step has its own next steps (seat people, then the characters). */}
      {step !== 'bag' && step !== 'grimoire' && nextButton}
    </main>
  );
}
