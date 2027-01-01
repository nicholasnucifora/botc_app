import { SeatMarks } from '../../components/SeatMarks';
import { hasFamilyMark } from '../../components/grimoireSeat';
import { useRedesign } from '../../redesign';
import { DesignSwitch } from '../../components/DesignSwitch';
import { Icon } from '../../components/LineIcon';
import { getCharacter } from '../../../data/characters';
import { NightOrder, WakeTitle } from './NightOrder';
import { useZenomancer } from '../game/useZenomancer';
import { ZenomancerAction, ZenomancerGoals } from '../game/Zenomancer';
import { canHaveGoal } from '../../../engine/characters/storyteller/zenomancer';
import { MissingStormChoice } from '../game/StormCatcher';
import { nightSpeaker, speakerRecord } from '../../../engine/characters/storyteller/knaves';
import { KnavesSetup, KnavesDusk, NightKnaves } from '../game/Knaves';
import { PairNames, RevolutionaryStatus, RevolutionaryWakeChoice } from '../game/Revolutionary';
import {
  registeredView,
  registrationForAnswer,
  revolutionaryForAnswer,
  nightRegistration,
  revolutionaryHelper,
  presentPair,
} from '../../../engine/characters/storyteller/revolutionary';
import { goonTrigger } from '../../../engine/night/choice';
import { useEffect, useMemo, useState } from 'react';
import { AngelNotes } from '../game/AngelNotes';
import { StorytellerCharactersPicker } from '../game/StorytellerCharactersPicker';
import { FiddlerButton } from '../game/FiddlerButton';
import { fiddlerAvailable, fiddlerDemons } from '../../../engine/characters/storyteller/fiddler';
import { LibrarianAction, LibrarianNotes } from '../game/LibrarianNotes';
import { Person } from '../game/ConsequenceForm';
import { canRecordSilence } from '../../../engine/selectors/consequences';
import { Sheet } from '../../components/Sheet';
import { AngelProtection } from '../game/AngelProtection';
import { TravellerCount } from '../game/TravellerCount';
import { SpiritOfIvory } from '../game/SpiritOfIvory';
import { useCanUndo, useGameStore } from '../../../app/gameStore';
import { newId } from '../../../app/ids';
import { useNavigation } from '../../../app/navigation';
import { runnerFor, useRunnerStore } from '../../../app/nightRunner';
import { nightContext, stepNotices } from '../../../engine/night/brief';
import { toymakerStatus } from '../../../engine/characters/storyteller/toymaker';
import { PlayerMode } from './PlayerMode';
import { hiddenIdentities, hasStorytellerCharacter } from '../../../engine/selectors/storyteller';
import { fibbinAtNight, fibbinForAnswer } from '../../../engine/characters/storyteller/fibbin';
import {
  nightVisits,
  currentStep,
  stepBehaviour,
  stepTitle,
  wokeForAbility,
} from '../../../engine/night/plan';
import { BriefGrimoire } from './BriefGrimoire';
import { GameHeader } from '../../components/GameHeader';
import { useWakeLock } from '../../hooks/useWakeLock';
import { useGame } from '../../useGame';
import { PhoneHolders } from './phoneHolders';
import { NightActionView, type NightInterruption } from './NightActionView';
import { nightTinkers } from '../../../engine/characters/bmr/tinker';
import { WakeBar } from './WakeBar';
import { AskedPlayer, ChoiceHandBack, PlayerStage } from './PlayerStage';
import { StepBrief } from './StepBrief';
import { StepResultView } from './StepResult';
import { sharedTwins, type StepEnv } from './stepEnv';

export function NightRunner({ gameId, night }: { gameId: string; night: number }) {
  const modern = useRedesign();
  const { state, script, dispatch } = useGame();
  const undo = useGameStore((s) => s.undo);
  const canUndo = useCanUndo();
  const reset = useNavigation((s) => s.reset);
  const navigate = useNavigation((s) => s.navigate);
  const setLocked = useNavigation((s) => s.setLocked);
  const stored = useRunnerStore((s) => s.runner);
  const update = useRunnerStore((s) => s.update);
  const zen = useZenomancer();
  const [fabled, setFabled] = useState(false);
  const [showGrimoire, setShowGrimoire] = useState(false);
  const [interruption, interrupt] = useState<NightInterruption | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const librarian = hasStorytellerCharacter(state, 'hellslibrarian');
  const closeGrimoire = () => {
    setFabled(false);
    setShowGrimoire(false);
    interrupt(null);
    setSelected(null);
  };

  const plan = useMemo(() => nightVisits(state, script, night), [state, script, night]);
  const step = currentStep(state, plan, night) ?? plan[plan.length - 1]!;
  const runner = runnerFor(stored, gameId, night, step.id);
  const tor = hiddenIdentities(state);
  // An older version may have left the phone with a player at a now-merged visit.
  const oldHandoff =
    stored?.gameId === gameId &&
    stored.night === night &&
    (tor ||
      stored.stepId === 'meet-lunatic' ||
      (stored.stepId.startsWith('lunatic') && stored.stepId.includes('-told'))) &&
    stored.stepId !== step.id &&
    ['player', 'handback', 'asked'].includes(stored.stage);
  const locked =
    !!zen.card ||
    oldHandoff ||
    runner.stage === 'player' ||
    runner.stage === 'handback' ||
    runner.stage === 'asked';

  useWakeLock(true);
  useEffect(() => {
    setLocked(locked);
  }, [locked, setLocked]);
  useEffect(() => () => setLocked(false), [setLocked]);

  const actor = step.actorIds[0] ? state.players[step.actorIds[0]] : undefined;
  const behaviour = stepBehaviour(step, night);
  const ctx =
    actor && (step.kind === 'character' || step.otherTwin)
      ? nightContext(state, night, actor, newId, step)
      : undefined;
  if (ctx && behaviour?.kind === 'character' && runner.subjectId) ctx.subjectId = runner.subjectId;
  const knaves =
    ctx && !step.asleep && !runner.declined
      ? nightSpeaker(
          ctx,
          behaviour,
          runner.choices,
          runner.speaker,
          step.actorIds[1],
          runner.otherSpeaker,
        )
      : null;
  if (ctx && knaves?.lie) ctx.knavesLie = true;
  const offerFibbin =
    !!ctx &&
    !ctx.knavesLie &&
    !step.asleep &&
    !runner.declined &&
    fibbinAtNight(ctx, behaviour, runner.choices);
  if (ctx && offerFibbin && runner.fibbin === true) ctx.fibbin = true;
  const registrationOffer =
    ctx &&
    !step.asleep &&
    !ctx.knavesLie &&
    !runner.declined &&
    !(behaviour?.kind === 'choose' && goonTrigger(ctx, runner.choices))
      ? nightRegistration(ctx, behaviour, runner.choices, runner.answer)
      : null;
  const registration = registrationForAnswer(state, registrationOffer, runner.revolutionary);
  if (ctx && registration) {
    ctx.revolutionary = registration;
    if (behaviour?.kind === 'number' || behaviour?.kind === 'oneOfTwo')
      ctx.state = registeredView(state, registration);
  }
  const leaveAsleep =
    step.kind === 'character' &&
    (behaviour?.kind === 'decide' || (tor && behaviour?.kind === 'gain'));
  const waking = !step.asleep && !leaveAsleep && runner.stage === 'brief';
  const privateVisit = step.tor || step.otherTwin;
  const helper = !privateVisit && waking && revolutionaryHelper(state, step.actorIds);
  const askPair =
    !privateVisit &&
    waking &&
    state.revolutionaryWakeTogether === null &&
    presentPair(state)?.some((id) => step.actorIds.includes(id));
  const env: StepEnv = {
    state,
    night,
    step,
    runner,
    behaviour,
    ctx,
    knaves,
    offerFibbin: offerFibbin && !registration,
    registrationOffer,
    set: (patch) => update({ ...runner, ...patch }),
    complete: (result, effects = [], then = [], skipped = false) => {
      // If this is undone, the step reopens at its brief (not mid-way, on the player screen).
      update({
        ...runner,
        stage: 'brief',
        view: 'prompt',
        fibbin: false,
        speaker: null,
        otherSpeaker: null,
        revolutionary: null,
        answer: ctx?.fibbin || knaves || registration ? null : runner.answer,
      });
      dispatch(
        ...(!skipped && actor && knaves && !knaves.waiting && result.kind !== 'declined'
          ? [
              ...speakerRecord(actor.id, runner.speaker, knaves.instruction),
              ...(knaves.other
                ? speakerRecord(knaves.other.id, runner.otherSpeaker, knaves.otherInstruction)
                : []),
            ]
          : []),
        ...revolutionaryForAnswer(ctx, result),
        ...fibbinForAnswer(ctx, result),
        ...effects,
        {
          type: 'NightStepCompleted',
          night,
          stepId: step.id,
          result,
          wokePlayerId: wokeForAbility(state, step, night, skipped),
        },
        ...then,
      );
      window.scrollTo(0, 0);
    },
  };

  if (zen.card) return zen.card;
  if (oldHandoff)
    return (
      <PlayerMode
        message="Hand back to the Storyteller"
        onStorytellerUnlock={() => update(runner)}
      />
    );
  // These players see the same card separately. Never give the player screen the recipient
  // list, even on reload.
  if (locked && (step.kind === 'travellerinfo' || step.duchess || step.storm))
    return <PlayerStage env={env} />;
  if (
    runner.stage === 'player' ||
    // A clue remains a clue on reload. Only a player who chose something
    // should ever see the choice confirmation screen.
    (runner.stage === 'handback' && (behaviour?.kind !== 'choose' || runner.view === 'answer')) ||
    (locked && (step.kind === 'minioninfo' || step.kind === 'demoninfo'))
  ) {
    return (
      <PhoneHolders.Provider value={step.actorIds.flatMap((id) => state.players[id] ?? [])}>
        <PlayerStage env={env} />
      </PhoneHolders.Provider>
    );
  }
  if (runner.stage === 'asked') {
    return <AskedPlayer env={env} />;
  }
  if (runner.stage === 'handback') {
    return (
      <PhoneHolders.Provider value={step.actorIds.flatMap((id) => state.players[id] ?? [])}>
        <ChoiceHandBack env={env} />
      </PhoneHolders.Provider>
    );
  }

  const tinkers = nightTinkers(state);
  const tinkerButton = (id: string) => (
    <button
      className="chip"
      key={id}
      onClick={() => {
        setSelected(null);
        interrupt({ kind: 'tinker', playerId: id });
      }}
    >
      Tinker · {state.players[id]!.name} may die
    </button>
  );
  const together = modern && runner.stage === 'brief' && sharedTwins(env);
  const simpleWake =
    modern &&
    step.kind === 'character' &&
    !!actor &&
    step.actorIds.length === 1 &&
    !step.asleep &&
    !leaveAsleep &&
    !(runner.stage === 'result' && step.toymaker);
  const index = plan.findIndex((s) => s.id === step.id);

  return (
    <main className={modern ? 'screen redesigned design-night' : 'screen'}>
      <header className="night-header">
        {modern ? (
          <GameHeader
            title={'Night ' + night}
            script={script.name}
            back={() => reset({ name: 'home' })}
            info={() => navigate({ name: 'guide', scriptId: state.scriptId })}
            undo={canUndo ? undo : undefined}
            tools={<DesignSwitch />}
          />
        ) : (
          <div className="screen-header">
            <button
              className="back-button"
              onClick={() => reset({ name: 'home' })}
              aria-label="Home"
            >
              ‹
            </button>
            <div className="grow">
              <strong>Night {night}</strong>
              <div className="muted" style={{ fontSize: '0.85rem' }}>
                {'Step ' + (index + 1) + ' of ' + plan.length}
              </div>
            </div>
            <DesignSwitch />
            <button
              className="icon-button info-button"
              onClick={() => navigate({ name: 'guide', scriptId: state.scriptId })}
              aria-label="Storyteller’s guide"
            >
              ⓘ
            </button>
            <button onClick={undo} disabled={!canUndo} style={{ opacity: canUndo ? 1 : 0.4 }}>
              Undo
            </button>
          </div>
        )}
        {modern ? (
          <>
            <NightOrder plan={plan} state={state} night={night} index={index} />
            {simpleWake ? (
              <WakeTitle env={env} />
            ) : (
              <h1>{together ? 'Wake both twins' : stepTitle(step)}</h1>
            )}
          </>
        ) : (
          <>
            {/* On a line of its own: there isn't room for it up there on a narrow phone. */}
            <div className="screen-header">
              <h1 className="grow" style={{ fontSize: '1.4rem' }}>
                {stepTitle(step)}
              </h1>
              <button onClick={() => setShowGrimoire(true)}>Grimoire</button>
            </div>
          </>
        )}
      </header>
      {!modern && (
        <div className="progress-bar" aria-hidden="true">
          <span style={{ width: `${(index / Math.max(1, plan.length - 1)) * 100}%` }} />
        </div>
      )}
      {!together &&
        !simpleWake &&
        !step.asleep &&
        !(runner.stage === 'result' && step.toymaker) && (
          <WakeBar
            state={state}
            playerIds={step.actorIds}
            {...(step.kind === 'demoninfo' && {
              prompt: 'Demon · Private handoff',
            })}
            asleep={leaveAsleep}
            {...(step.kind === 'travellerinfo' &&
              step.actorIds.length > 1 && {
                prompt:
                  runner.stage === 'result'
                    ? 'Have you shown everyone here who the Demon is?'
                    : 'Wake one Traveller at a time',
              })}
          />
        )}

      {askPair && <RevolutionaryWakeChoice />}
      {helper && (
        <div className="notice info">
          Also wake <PairNames ids={[helper.helperId]} /> to help{' '}
          <PairNames ids={[helper.actorId]} />
          {step.actorIds.length > 1 ? ' on their turn only' : ''}.
        </div>
      )}
      <AngelNotes step={step} />
      <LibrarianNotes step={step} />
      {runner.stage === 'brief' &&
        actor &&
        (step.kind === 'demoninfo' || step.kind === 'character') && (
          <FiddlerButton compact demonId={actor.id} />
        )}
      {step.kind === 'dusk' && <KnavesDusk />}
      {state.storytellerCharacters.includes('knaves') && !state.knaves ? (
        <KnavesSetup />
      ) : runner.stage === 'brief' ? (
        <>
          {behaviour?.kind !== 'choose' && <NightKnaves env={env} />}
          {(!knaves?.waiting || behaviour?.kind === 'choose') && (
            <StepBrief
              env={env}
              onGoal={zen.open}
              notices={stepNotices(state, step, night, newId)}
            />
          )}
        </>
      ) : (
        <StepResultView env={env} />
      )}

      {modern && (
        <button className="night-book" onClick={() => setShowGrimoire(true)}>
          <Icon name="book" />
          Grimoire
        </button>
      )}
      {showGrimoire && (
        <div className="overlay" role="dialog" aria-modal="true" aria-label="Grimoire">
          <div className="overlay-header">
            <div className="grow" style={{ fontWeight: 600 }}>
              Grimoire
            </div>
            <button className="icon-button" onClick={closeGrimoire} aria-label="Close">
              ✕
            </button>
          </div>
          <div className="overlay-body">
            {interruption ? (
              <NightActionView action={interruption} onDone={closeGrimoire} />
            ) : (
              <>
                <TravellerCount state={state} />
                <BriefGrimoire
                  step={step}
                  night={night}
                  full
                  state={state}
                  onPlayerTap={(id) => {
                    if (
                      modern ||
                      hasFamilyMark(state, id) ||
                      tinkers.some((p) => p.id === id) ||
                      canHaveGoal(state, id) ||
                      canRecordSilence(state, id) ||
                      (fiddlerAvailable(state) && fiddlerDemons(state).some((p) => p.id === id))
                    )
                      setSelected(id);
                    else if (state.players[id]?.alive) interrupt({ kind: 'leave', playerId: id });
                  }}
                />
                {tinkers.map((p) => tinkerButton(p.id))}
                <ZenomancerGoals open={zen.open} />
                <FiddlerButton allowAdd />
                <button onClick={() => setFabled(true)}>Fabled &amp; Loric</button>
                {registration ? <RevolutionaryWakeChoice /> : <RevolutionaryStatus />}
                {hasStorytellerCharacter(state, 'toymaker') && (
                  <p className="notice info">Toymaker · {toymakerStatus(state)}</p>
                )}
                <MissingStormChoice />
                <AngelProtection />
                <SpiritOfIvory />
                <AngelNotes all />
                <LibrarianNotes all onDone={closeGrimoire} />
                <p className="muted" style={{ textAlign: 'center', fontSize: '0.85rem' }}>
                  {modern
                    ? 'Tap a player for their character guide and actions.'
                    : zen.enabled
                      ? 'Tap a player to manage a private goal or other actions.'
                      : librarian
                        ? 'Tap a player if they broke silence or need to leave.'
                        : 'Someone has to leave? Tap them.'}
                </p>
                {selected && (
                  <Sheet label="Player actions" onClose={() => setSelected(null)}>
                    <div className="row">
                      <strong className="grow">
                        <Person id={selected} />
                      </strong>
                      <button className="chip" onClick={() => setSelected(null)}>
                        Close
                      </button>
                    </div>
                    {state.players[selected] && (
                      <SeatMarks state={state} player={state.players[selected]} />
                    )}
                    {modern && state.players[selected]?.characterId && (
                      <button
                        onClick={() => {
                          const characterId = state.players[selected]!.characterId!;
                          setSelected(null);
                          closeGrimoire();
                          navigate({ name: 'characterGuide', characterId });
                        }}
                      >
                        {getCharacter(state.players[selected]!.characterId!).name} · Full guide
                      </button>
                    )}
                    <LibrarianNotes playerId={selected} onDone={closeGrimoire} />
                    <ZenomancerAction
                      playerId={selected}
                      open={(id) => {
                        setSelected(null);
                        zen.open(id);
                      }}
                    />
                    {tinkers.some((p) => p.id === selected) && tinkerButton(selected)}
                    <FiddlerButton demonId={selected} />
                    <LibrarianAction playerId={selected} onDone={closeGrimoire} />
                    {state.players[selected]?.alive && (
                      <button
                        onClick={() => {
                          interrupt({ kind: 'leave', playerId: selected });
                          setSelected(null);
                        }}
                      >
                        Left the game
                      </button>
                    )}
                  </Sheet>
                )}
              </>
            )}
          </div>
        </div>
      )}
      {showGrimoire && fabled && <StorytellerCharactersPicker onClose={() => setFabled(false)} />}
      {zen.sheet}
    </main>
  );
}
