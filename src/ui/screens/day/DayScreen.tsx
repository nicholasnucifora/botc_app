import { GameCircle } from '../../components/GameCircle';
import { ActionPicker } from './ActionPicker';
import { hiddenIdentities } from '../../../engine/selectors/storyteller';
import { GameHeader } from '../../components/GameHeader';
import { DayHeading, TableSafe, OpenNominations } from '../../components/DayTable';
import { useRedesign } from '../../redesign';
import { voteTargets } from '../../../engine/day/votes';
import { DesignSwitch } from '../../components/DesignSwitch';
import { useZenomancer } from '../game/useZenomancer';
import { ZenomancerGoals } from '../game/Zenomancer';
import { MissingStormChoice } from '../game/StormCatcher';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AngelProtection } from '../game/AngelProtection';
import { FiddlerButton } from '../game/FiddlerButton';
import { RevolutionaryStatus } from '../game/Revolutionary';
import { TravellerCount } from '../game/TravellerCount';
import { SpiritOfIvory } from '../game/SpiritOfIvory';
import { AngelNotes } from '../game/AngelNotes';
import { LibrarianNotes } from '../game/LibrarianNotes';
import { useCanUndo, useGameStore } from '../../../app/gameStore';
import { currentHostId } from '../../../app/hostSession';
import { newId } from '../../../app/ids';
import { useNavigation } from '../../../app/navigation';
import { doomsayerCallers } from '../../../engine/day/doomsayer';
import { playerLabel } from '../../../engine/selectors/players';
import { dayActors, dayIsOver, type DayActors } from '../../../engine/day/actions';
import { note, who } from '../../../engine/day/note';
import { pendingGnome } from '../../../engine/day/gnome';
import { dayNotices } from '../../../engine/day/notices';
import {
  storytellerNominates,
  fixedNominator,
  bishopOwed,
  canBeNominated,
  canNominate,
  canVote,
  deadVoteToken,
  deadVoteChange,
  currentNomination,
  theBlock,
} from '../../../engine/day/nominations';
import type { DeathCause, GameState, PlayerState } from '../../../engine/model/state';
import type { PlayerId } from '../../../engine/model/types';
import { DuskOutcome } from './DuskOutcome';
import { duskWin } from '../../../engine/resolution/wins';
import { livingCounts, deathsDuring } from '../../../engine/selectors/life';
import { witchCurse } from '../../../engine/selectors/status';
import { veteranSilenceMs } from '../../../engine/selectors/storyteller';
import { Icon } from '../../components/LineIcon';
import { GameClock } from '../../components/GameClock';
import { NoteParts } from '../../components/NoteParts';
import { GrimoireView, type SeatExtras } from '../../components/GrimoireView';
import { Sheet } from '../../components/Sheet';
import { useGame } from '../../useGame';
import { StorytellerCharactersPicker } from '../game/StorytellerCharactersPicker';
import { GnomeAnnouncement } from '../game/GnomeAnnouncement';
import { WinCard } from '../game/WinCard';
import { DayNotesCard } from './DayNotesCard';
import { DuchessSheet } from '../game/Duchess';
import { Ferryman } from '../game/Ferryman';
import { DemonBluffs } from './DemonBluffs';
import { DaySeatSheet, DeadVoteControl } from './DaySeatSheet';
import { DayTimerPanel } from './DayTimerPanel';
import {
  NominationBanner,
  NominationList,
  NominationsBar,
  VoteLine,
  type Nominating,
} from './NominationsCard';
import { ProposalView } from './ProposalView';
import { SavantCard, SavantSheet } from './SavantTool';
import { SpeechTimerPanel } from './SpeechTimerPanel';
import { TownSquare } from './TownSquare';
import { TravellerArrival, TravellerJoinSheet } from './TravellerJoinSheet';
import { pickPrompt, preview, type ActionStart } from './dayActions';
import { useMatronDraft } from './matronDraft';
import { MatronTurn } from './MatronTurn';
import { dayToolsOnScript, tracksNominations, DAY_TOOLS, type DayTool } from './dayAbilities';
import { DayFlagsCard, JugglerSheet } from './SnvDayTools';
import { RichText } from '../../components/RichText';

/** A Townsfolk's day ability being used (shown in a pop-up). */
type Tool = { kind: DayTool; playerId: PlayerId };

/**
 * The day: timers, things to watch, the grimoire, and recording what happens (executions,
 * deaths, the Slayer, the Virgin, Travellers). Tap a player for what could happen to them, or
 * an action button and then the player. Either way a pop-up shows the outcome to confirm.
 * On scripts where it matters who nominated and voted (S&V), those are recorded too.
 *
 * It comes in two parts. First everyone talks; then "Proceed to nominations" brings up what only
 * matters from then on (the votes needed, recording nominations, executions, the Virgin and the
 * Witch, ending the day). The Storyteller can go back if that was too early.
 *
 * The phone doubles as the table's timer, so the grimoire starts hidden: just names and who is
 * dead. Anything that could give away a character (tokens, notes, role buttons, win warnings)
 * only shows once the Storyteller reveals it, and hides again when the screen turns off.
 */
export function DayScreen({ day }: { day: number }) {
  const { state, script, dispatch } = useGame();
  const modern = useRedesign();
  const [dial, setDial] = useState<HTMLDivElement | null>(null);
  // Scratch count for votes taken at the table. Recorded votes always take precedence.
  const [manual, setManual] = useState<{ dawnSeq: number; votes: number } | null>(null);
  const [draft, edit] = useState<string | null>(null);
  const centre = modern ? <div className="day-dial" ref={setDial} /> : undefined;
  const events = useGameStore((s) => s.game?.events);
  const undo = useGameStore((s) => s.undo);
  const canUndo = useCanUndo();
  const reset = useNavigation((s) => s.reset);
  const navigate = useNavigation((s) => s.navigate);
  const [seat, setSeat] = useState<PlayerId | null>(null);
  const [action, setAction] = useState<ActionStart | null>(null);
  const [joining, setJoining] = useState(false);
  // Only resume a handoff for the last arrival on this phone. The player's role and
  // side always come from the game. A reload must never expose the day underneath.
  const handoffKey = JSON.stringify(['botc.arrival', currentHostId(), state.id, day]);
  const [arrival, setArrival] = useState<PlayerId | null>(() => {
    const last = events?.at(-1)?.event;
    const seat = events?.at(-3)?.event;
    if (
      last?.type !== 'TravellerAlignmentSet' ||
      seat?.type !== 'PlayerSeated' ||
      seat.playerId !== last.playerId
    )
      return null;
    try {
      return sessionStorage.getItem(handoffKey) === last.playerId ? last.playerId : null;
    } catch {
      return null;
    }
  });
  const handoff = (id: PlayerId | null) => {
    setJoining(false);
    setArrival(id);
    try {
      if (id) sessionStorage.setItem(handoffKey, id);
      else sessionStorage.removeItem(handoffKey);
    } catch {
      /* The handoff still works without session storage. */
    }
  };
  const matron = useMatronDraft(state, day);
  const zen = useZenomancer();
  const privateDay = useRef<HTMLElement>(null);
  const [fabled, setFabled] = useState(false);
  const [duchess, setDuchess] = useState(false);
  const [tool, setTool] = useState<Tool | null>(null);
  /** A day ability's button was pressed: now pick who is using (or bluffing) it. */
  const [toolPick, setToolPick] = useState<DayTool | null>(null);
  /** Recording a nomination: it's all public, so hiding the grimoire doesn't interrupt it. */
  // Resume an unfinished count after a reload, including during a Traveller handoff.
  // Only the open row belongs to this tab. The game log supplies every hand and weight.
  const voteKey = JSON.stringify(['botc.openVote', currentHostId(), state.id, day]);
  const [nominating, setNominating] = useState<Nominating | null>(() => {
    try {
      const id = sessionStorage.getItem(voteKey);
      if (
        state.nominationsOpen &&
        id &&
        state.nominations.some((n) => n.day === day && n.id === id)
      )
        return { step: 'vote', nominationId: id };
    } catch {
      /* Session storage can be disabled. */
    }
    return null;
  });
  /** The phone is with the Savant, showing them what they were told. */
  const [savantCard, setSavantCard] = useState<string[] | null>(null);
  const setLocked = useNavigation((s) => s.setLocked);
  const handingOver = !!savantCard || !!zen.card;
  useEffect(() => {
    if (!handingOver) return;
    setLocked(true);
    return () => setLocked(false);
  }, [handingOver, setLocked]);
  /** The phone is with the Demon, showing them their bluffs. */
  const [showingBluffs, setShowingBluffs] = useState(false);
  const showCircle = () =>
    grimoireRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  const pickTool = (kind: DayTool) => {
    setTool(null);
    setSeat(null);
    setNominating(null);
    setToolPick(kind);
    if (!modern) showCircle();
  };
  const grimoireRef = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLElement>(null);
  const open = state.nominationsOpen;
  const actors = dayActors(state);
  const { butcher, execution } = actors;
  /** Today’s execution has happened (and the Butcher can’t add one): night is next. */
  const over = dayIsOver(state);
  const changeStage = (event: 'NominationsOpened' | 'NominationsClosed') => {
    setManual(null);
    edit(null);
    setSeat(null);
    setAction(null);
    setToolPick(null);
    setNominating(null);
    dispatch({ type: event });
    // What's on screen has just changed: start from the top of it.
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const [revealed, setRevealed] = useState(false);
  const gnome = revealed && !joining && !seat && pendingGnome(state);
  const hide = () => {
    zen.close();
    setDuchess(false);
    setFabled(false);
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
        setDuchess(false);
        setFabled(false);
        setRevealed(false);
        setSeat(null);
        setAction(null);
        setTool(null);
        setToolPick(null);
        setSavantCard(null);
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
    if (start.kind !== 'gnome' || !start.playerId) setNominating(null);
    const forced = start.kind === 'virgin' ? fixedNominator(state, start.actorId) : undefined;
    setAction(forced ? { ...start, playerId: forced.player.id } : start);
    if (!modern) showCircle();
  };
  const done = () => {
    setAction(null);
    setSeat(null);
  };

  const tracking = tracksNominations(state);
  // Undo can take away the nomination being voted on.
  const voting =
    nominating?.step === 'vote'
      ? state.nominations.find((n) => n.id === nominating.nominationId)
      : undefined;
  // Or take the day back from nominations altogether.
  const nominationStep = !open || (nominating?.step === 'vote' && !voting) ? null : nominating;
  const openVoteId = open && voting?.day === day ? voting.id : null;
  useEffect(() => {
    try {
      if (openVoteId) sessionStorage.setItem(voteKey, openVoteId);
      else sessionStorage.removeItem(voteKey);
    } catch {
      /* Without storage the row can still be opened by hand. */
    }
  }, [voteKey, openVoteId]);
  // Done can close a vote with no hands raised. Keep the Gnome's live action with
  // that vote, never on an older vote reopened for editing or on the public timer.
  const activeVote = voting && voting.id === currentNomination(state)?.id;
  const notes = revealed
    ? dayNotices(state).filter(({ act }) => act?.kind !== 'gnome' || !act.playerId || activeVote)
    : [];
  const gnomeActions = notes.flatMap(({ act }) =>
    act?.kind === 'gnome' && act.playerId && act.actorId ? [act] : [],
  );
  const startNomination = () => {
    setSeat(null);
    setAction(null);
    setToolPick(null);
    setNominating(
      butcher ? { step: 'nominee', nominatorId: butcher.player.id } : { step: 'nominator' },
    );
    showCircle();
  };
  const tapDuringNomination = (id: PlayerId) => {
    if (nominationStep?.step === 'nominator') {
      setNominating({ step: 'nominee', nominatorId: id });
    } else if (nominationStep?.step === 'nominee') {
      const nominationId = newId();
      const cursed =
        (!storytellerNominates(state) || !!execution) &&
        witchCurse(state, nominationStep.nominatorId);
      dispatch({
        type: 'NominationMade',
        nominationId,
        nominatorId: nominationStep.nominatorId,
        nomineeId: id,
      });
      setNominating({ step: 'vote', nominationId });
      // The Witch's curse goes off as they nominate. The nomination carries on either way.
      if (cursed) setAction({ kind: 'witch', playerId: nominationStep.nominatorId });
    } else if (voting) {
      dispatch({
        type: 'VoteRecorded',
        fixedRound: true,
        nominationId: voting.id,
        voterId: id,
        voted: !voting.voterIds.includes(id),
      });
    }
  };
  // Wait for a possible double-tap. A single tap opens only the vote on the public circle.
  const pendingTap = useRef<{ id: PlayerId; timer: number } | null>(null);
  // Keep the short tap window across hand counts, but never across nominations.
  const tapScope = voting?.id ?? state;
  const idleCircle =
    !nominationStep &&
    !picking &&
    !toolPick &&
    !seat &&
    !action &&
    !tool &&
    !joining &&
    !fabled &&
    !duchess &&
    !arrival &&
    !matron.draft &&
    !zen.sheet &&
    !zen.card &&
    !showingBluffs &&
    !savantCard;
  const cancelTap = () => {
    if (pendingTap.current) window.clearTimeout(pendingTap.current.timer);
    pendingTap.current = null;
  };
  useEffect(() => {
    document.addEventListener('visibilitychange', cancelTap);
    return () => {
      cancelTap();
      document.removeEventListener('visibilitychange', cancelTap);
    };
  }, [tapScope, idleCircle, revealed]);
  const tapPlayer = (id: PlayerId) => {
    const previous = pendingTap.current;
    cancelTap();
    const token = deadVoteToken(state, id);
    if (token && (idleCircle || voting)) {
      if (previous?.id === id) {
        // While counting hands the first tap already recorded the vote.
        if (!voting) {
          const change = deadVoteChange(state, id);
          if (change) dispatch(change);
        }
        return;
      }
      pendingTap.current = {
        id,
        timer: window.setTimeout(() => {
          pendingTap.current = null;
          if (idleCircle && !document.hidden) setSeat(id);
        }, 350),
      };
      if (!voting) return;
    }
    if (nominationStep) {
      tapDuringNomination(id);
    } else if (toolPick) {
      setTool({ kind: toolPick, playerId: id });
      setToolPick(null);
    } else if (picking) {
      setAction({ ...action, playerId: id });
    } else {
      setRevealed(true);
      setSeat(id);
    }
  };
  const showTokens = state.seating.some((id) => deadVoteToken(state, id));
  /** What a seat looks like right now, hidden or not: valid picks, who has voted. */
  const seatLook = (p: PlayerState): SeatExtras => {
    const token = showTokens && deadVoteToken(state, p.id);
    const marker = token ? { voteToken: token === 'available' } : {};
    if (nominationStep?.step === 'nominator')
      return { ...marker, disabled: !canNominate(state, p.id, day) };
    if (nominationStep?.step === 'nominee') {
      return {
        ...marker,
        disabled: !canBeNominated(state, p.id, day),
        highlight: p.id === nominationStep.nominatorId,
      };
    }
    if (voting) {
      return {
        ...marker,
        disabled: !canVote(state, voting, p.id),
        highlight: voting.voterIds.includes(p.id),
      };
    }
    // Anyone can claim to be using one, and greying anyone out here could give someone away.
    if (toolPick) return marker;
    if (picking) {
      return {
        ...marker,
        disabled: Boolean(preview(state, action, p.id).blocked),
      };
    }
    return {
      ...marker,
      highlight: p.id === seat || p.id === action?.playerId,
    };
  };
  const block = tracking ? theBlock(state, day) : null;

  const high = manual?.dawnSeq === dawnSeq ? manual.votes : null;
  const targets =
    modern && open
      ? voteTargets(
          state,
          block ?? (high === null ? null : { votes: high, nomineeId: null }),
          voting,
        )
      : null;
  const canEdit = !block && !voting && !execution;
  const minimum = voteTargets(state, null)?.needed ?? 1;
  const validHigh = draft !== null && /^\d{1,3}$/.test(draft) && Number(draft) >= minimum;
  if (arrival) return <TravellerArrival playerId={arrival} onClose={() => handoff(null)} />;
  if (matron.draft)
    return (
      <MatronTurn
        draft={matron.draft}
        change={matron.change}
        onReturn={() => {
          matron.change(null);
          setRevealed(true);
          requestAnimationFrame(() => privateDay.current?.scrollIntoView({ block: 'start' }));
        }}
      />
    );

  const execute = (open || actors.mad.length > 0 || actors.butcher) && (
    <button
      onClick={() =>
        startAction({ kind: 'execute', playerId: actors.butcher?.nomination?.nomineeId })
      }
      disabled={over}
    >
      {actors.butcher ? 'Butcher execution' : over ? 'Executed today' : 'Execution'}
    </button>
  );
  const actions = revealed && (
    <DayActions
      execution={modern ? null : execute}
      linked={modern ? notes.flatMap((n) => (n.act ? [n.act] : [])) : []}
      state={state}
      actors={actors}
      day={day}
      onAction={startAction}
      onMatron={matron.start}
      onJoin={() => setJoining(true)}
      onFabled={() => setFabled(true)}
    />
  );
  return (
    // Room at the bottom so the floating Hide button never covers "End the day".
    <main
      ref={topRef}
      className={modern ? 'screen redesigned design-day day-layout day-3' : 'screen'}
      style={handingOver ? { display: 'none' } : revealed ? { paddingBottom: 88 } : undefined}
    >
      {modern ? (
        <GameHeader
          title={'Day ' + day}
          script={script.name}
          back={() => reset({ name: 'home' })}
          info={() => navigate({ name: 'guide', scriptId: state.scriptId })}
          undo={canUndo ? undo : undefined}
          tools={<DesignSwitch />}
        />
      ) : (
        <header className="screen-header">
          <button className="back-button" onClick={() => reset({ name: 'home' })} aria-label="Home">
            ‹
          </button>
          <div className="grow">
            <h1>Day {day}</h1>
            <div className="day-subtitle">
              <span className="day-stage">{open ? 'Nominations' : 'Discussion'}</span>
              <GameClock />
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
        </header>
      )}
      <WinCard />
      {modern && (
        <DayHeading
          shown={revealed}
          toggle={revealed ? hide : () => setRevealed(true)}
          headingRef={privateDay}
        />
      )}
      <DayTimerPanel
        dial={modern ? dial : undefined}
        revealed={revealed}
        target={
          execution ? (
            <span>Execution recorded</span>
          ) : !targets ? (
            <span>Voudon</span>
          ) : (
            <button
              className="round-target"
              disabled={!canEdit}
              aria-label={canEdit ? 'Edit highest vote total' : undefined}
              onClick={() => edit(high?.toString() ?? '')}
            >
              <strong>
                {targets.needed} {targets.tie ? 'to lead' : 'votes'}
              </strong>
              <span>{targets.tie ? targets.tie + ' to tie' : 'to go on the block'}</span>
            </button>
          )
        }
        silenceMs={veteranSilenceMs(state)}
        gameId={state.id}
        day={day}
        dawnSeq={dawnSeq}
        alive={livingCounts(state, 'vote').alive}
        nominationsOpen={open}
        onProceed={() => changeStage('NominationsOpened')}
      />
      {open && (
        <>
          {!execution && !voting && (!modern || !targets || block) && (
            <VoteLine state={state} block={block} />
          )}
          <SpeechTimerPanel gameId={state.id} dawnSeq={dawnSeq} />
        </>
      )}
      {revealed ? (
        <>
          {!modern && (
            <section className="card shown-grimoire" ref={privateDay}>
              <span className="grow">Grimoire shown: roles are visible.</span>
              <button className="primary" onClick={hide}>
                Hide grimoire
              </button>
            </section>
          )}
          <TravellerCount state={state} />
          {gnome && <GnomeAnnouncement key={gnome.id} actor={gnome} />}
          <Ferryman />
          {!joining && !savantCard && !showingBluffs && (
            <>
              <AngelNotes autoOpen={idleCircle} />
              <LibrarianNotes />
              <ZenomancerGoals open={zen.open} />
              <MissingStormChoice />
              <AngelProtection />
              <SpiritOfIvory />
            </>
          )}
          <DayNotesCard
            state={state}
            notes={notes}
            onAct={(act) => {
              if (act.kind === 'duchess') setDuchess(true);
              else if (act.kind === 'matron') matron.start(act.actorId);
              else startAction(act);
            }}
            onMark={(mark) => dispatch(...mark.events(newId))}
          />
          <DayFlagsCard state={state} day={day} />
        </>
      ) : modern ? null : (
        <section className="card hidden-grimoire">
          <span>
            Grimoire hidden: safe to leave on the table as a timer.{' '}
            <span className="muted">
              Show it for the roles and reminders of what to watch for today.
            </span>
          </span>
          <button className="primary" onClick={() => setRevealed(true)}>
            Show grimoire &amp; things to watch
          </button>
        </section>
      )}
      <div
        className="day-board"
        ref={grimoireRef}
        style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
      >
        {gnomeActions.map((act) => (
          <div className="notice warning" key={act.actorId}>
            <NoteParts
              state={state}
              roleIcons={false}
              parts={note`Only if ${who(act.actorId!)} (Gnome) speaks up before voting.`}
            />
            <button
              className="link-button"
              style={{ display: 'block' }}
              onClick={() => startAction(act)}
            >
              Record Gnome kill
            </button>
          </div>
        ))}
        {nominationStep ? (
          <NominationBanner
            state={state}
            day={day}
            nominating={nominationStep}
            onDone={() => setNominating(null)}
            onRemove={(nominationId) => {
              setNominating(null);
              dispatch({ type: 'NominationRemoved', nominationId });
            }}
          />
        ) : (
          tracking &&
          open &&
          (!execution || (revealed && butcher && !butcher.nomination)) && (
            <NominationsBar state={state} day={day} onStart={startNomination} />
          )
        )}
        {modern && toolPick && (
          <Sheet
            label="Day ability"
            title={toolPick === 'juggler' ? 'Juggler guesses' : 'Savant visit'}
            onClose={() => setToolPick(null)}
          >
            <p>{toolPick === 'juggler' ? 'Who is juggling?' : 'Who visited?'}</p>
            <GameCircle state={state} choose={tapPlayer} />
          </Sheet>
        )}
        {toolPick && !modern && (
          <div className="pick-banner">
            <span className="grow">
              {DAY_TOOLS.find((t) => t.kind === toolPick)?.who} Tap them.
            </span>
            <button onClick={() => setToolPick(null)}>Cancel</button>
          </div>
        )}
        {picking && !modern && (
          <div className="pick-banner">
            <span className="grow">{pickPrompt(state, action)} Tap them.</span>
            <button onClick={() => setAction(null)}>Cancel</button>
          </div>
        )}
        {revealed ? (
          <GrimoireView
            centre={centre}
            showGoals
            state={state}
            bluffs="none"
            {...(!modern &&
              !picking &&
              !nominationStep &&
              !toolPick && {
                onShowBluffs: () => setShowingBluffs(true),
              })}
            onPlayerTap={tapPlayer}
            seat={seatLook}
          />
        ) : (
          <TownSquare centre={centre} state={state} seat={seatLook} onPlayerTap={tapPlayer} />
        )}
        {!modern && showTokens && (idleCircle || voting) && (
          <div className="vote-key">
            Dead votes <span className="vote-token available" />
            Available <span className="vote-token" />
            Used
            {idleCircle && (
              <div>
                <span className="vote-touch">Tap a dead player to check their vote.</span>
                <span className="vote-mouse">Click a dead player to check their vote.</span>
                {state.seating.some((id) => deadVoteChange(state, id)) && (
                  <>
                    <span className="vote-touch"> Double-tap to change it.</span>
                    <span className="vote-mouse"> Double-click to change it.</span>
                  </>
                )}
              </div>
            )}
          </div>
        )}
        {!modern && !showTokens && revealed && !picking && !nominationStep && !toolPick && (
          <p className="muted" style={{ margin: 0, fontSize: '0.85rem', textAlign: 'center' }}>
            Tap a player to record what happened to them.
          </p>
        )}
        {tracking && open && (
          <NominationList
            state={state}
            day={day}
            nominating={nominationStep}
            onOpen={(n) => {
              // Tapping the one that's open closes it.
              setNominating(voting?.id === n.id ? null : { step: 'vote', nominationId: n.id });
              setSeat(null);
              setAction(null);
              setToolPick(null);
              if (voting?.id !== n.id) showCircle();
            }}
          />
        )}
      </div>
      <DayTools state={state} onPickTool={pickTool} />
      {revealed && <RevolutionaryStatus />}
      {modern && revealed ? (
        <>
          <details className="more-day" key={open ? 'nominations' : 'discussion'}>
            <summary>Day actions</summary>
            {!hiddenIdentities(state) &&
              state.bluffs.length > 0 &&
              !picking &&
              !nominationStep &&
              !toolPick && (
                <button className="day-bluffs" onClick={() => setShowingBluffs(true)}>
                  Show the Demon bluffs (if the Demon asks)
                </button>
              )}
            {actions}
            {open && (
              <button className="quiet-return" onClick={() => changeStage('NominationsClosed')}>
                Back to discussion
              </button>
            )}
            <footer className="day-duration">
              <GameClock />
            </footer>
          </details>
          {execute && <div className="day-execution">{execute}</div>}
        </>
      ) : (
        actions
      )}
      {revealed && butcher && (
        <section className="notice warning" style={{ lineHeight: 1.65 }}>
          <NoteParts
            state={state}
            roleIcons={false}
            parts={
              butcher.nomination
                ? note`${who(butcher.player)} (Butcher) nominated ${who(butcher.nomination.nomineeId)}. If the vote passed, record the second execution.`
                : note`Does ${who(butcher.player)} (Butcher) want to nominate? Count this vote separately.`
            }
          />
          {tracking && open && !butcher.nomination && !nominationStep && (
            <button className="link-button" style={{ display: 'block' }} onClick={startNomination}>
              Record nomination
            </button>
          )}
        </section>
      )}
      {revealed && over && !actors.moonchild && (
        <p className="notice info" style={{ margin: 0 }}>
          That’s today’s execution, so the day is over: no more nominations. End the day when you’re
          ready.
        </p>
      )}
      {open || execution ? (
        (!modern || revealed) && (
          <>
            <EndDay
              state={state}
              day={day}
              hidden={!revealed}
              hasButcherTurn={!!butcher}
              moonchild={actors.moonchild}
              recordChoice={(actorId) => startAction({ kind: 'moonchild', actorId })}
              onReveal={() => {
                setRevealed(true);
                requestAnimationFrame(() => window.scrollTo(0, document.body.scrollHeight));
              }}
            />
            {open && !modern && (
              <button onClick={() => changeStage('NominationsClosed')}>‹ Back to the day</button>
            )}
          </>
        )
      ) : modern ? (
        <OpenNominations open={() => changeStage('NominationsOpened')} />
      ) : (
        <button className="primary" onClick={() => changeStage('NominationsOpened')}>
          Proceed to nominations
        </button>
      )}

      {modern && !revealed && <TableSafe />}
      {modern && open && targets && canEdit && draft !== null && (
        <Sheet label="Highest vote total" onClose={() => edit(null)}>
          <label>
            Highest vote total
            <input
              autoFocus
              type="text"
              inputMode="numeric"
              maxLength={3}
              value={draft}
              onChange={(e) => edit(e.target.value)}
            />
          </label>
          <p className="muted">
            Enter {minimum} or more. This only changes the target on the clock.
          </p>
          <button
            className="primary"
            disabled={!validHigh}
            onClick={() => {
              setManual({ dawnSeq, votes: Number(draft) });
              edit(null);
            }}
          >
            Set highest vote
          </button>
          <button
            onClick={() => {
              setManual(null);
              edit(null);
            }}
          >
            Clear highest vote
          </button>
        </Sheet>
      )}
      {modern && picking && (
        <Sheet label="Choose a player" title={actionNames[action.kind]} onClose={done}>
          <ActionPicker
            state={state}
            start={action}
            choose={tapPlayer}
            Circle={(options) => <GameCircle {...options} state={state} />}
          />
        </Sheet>
      )}
      {action?.playerId && (
        <Sheet
          tall={action.kind === 'doomsayer'}
          title={actionNames[action.kind]}
          label="What happens"
          onClose={done}
        >
          <ProposalView
            start={action}
            playerId={action.playerId}
            // Back to the player's options if they were tapped first, or to the vote it came up
            // in, else to picking again.
            onBack={() =>
              seat || nominationStep
                ? setAction(null)
                : setAction({ ...action, playerId: undefined })
            }
            onDone={done}
          />
        </Sheet>
      )}
      {seat && !action && (
        <Sheet
          title={revealed ? 'Player details' : undefined}
          label={state.players[seat]?.name ?? 'Player'}
          onClose={() => setSeat(null)}
        >
          {revealed ? (
            <DaySeatSheet
              playerId={seat}
              onAction={(a) => (a.playerId ? setAction(a) : startAction(a))}
              onClose={() => setSeat(null)}
              onGoal={(id) => {
                setSeat(null);
                zen.open(id);
              }}
            />
          ) : (
            <>
              <div className="row">
                <strong className="grow">
                  <NoteParts state={state} parts={[who(seat)]} roleIcons={false} />
                </strong>
                <button onClick={() => setSeat(null)}>Close</button>
              </div>
              <DeadVoteControl playerId={seat} publicView onClose={() => setSeat(null)} />
            </>
          )}
        </Sheet>
      )}
      {tool && state.players[tool.playerId] && (
        <Sheet
          title={tool.kind === 'juggler' ? 'Juggler guesses' : 'Savant visit'}
          label="Day ability"
          closeLabel="Done"
          tall
          onClose={() => setTool(null)}
        >
          {tool.kind === 'savant' && (
            <SavantSheet
              savant={state.players[tool.playerId]!}
              onClose={() => setTool(null)}
              onShow={(statements) => {
                setTool(null);
                setSavantCard(statements);
              }}
            />
          )}
          {tool.kind === 'juggler' && (
            <JugglerSheet juggler={state.players[tool.playerId]!} onClose={() => setTool(null)} />
          )}
        </Sheet>
      )}
      {revealed && !joining && !savantCard && !showingBluffs && (
        // Always in reach while roles are on screen, however far down the grimoire you are.
        <button className="primary hide-grimoire-fab" onClick={hide}>
          Hide grimoire
        </button>
      )}
      {joining && <TravellerJoinSheet onJoin={handoff} onClose={() => setJoining(false)} />}
      {revealed && fabled && (
        <StorytellerCharactersPicker
          onClose={(showDayNotes) => {
            setFabled(false);
            if (showDayNotes)
              requestAnimationFrame(() => privateDay.current?.scrollIntoView({ block: 'start' }));
          }}
        />
      )}
      {revealed && duchess && <DuchessSheet day={day} onClose={() => setDuchess(false)} />}
      {/* Keep the discussion timer running, with private controls out of reach during handoff. */}
      {savantCard &&
        createPortal(
          <SavantCard statements={savantCard} onDone={() => setSavantCard(null)} />,
          document.body,
        )}
      {revealed && zen.sheet}
      {zen.card && createPortal(zen.card, document.body)}
      {showingBluffs && (
        <DemonBluffs bluffs={state.bluffs} onDone={() => setShowingBluffs(false)} />
      )}
    </main>
  );
}

/**
 * Abilities with their own tool. Always here on a script that has them, in both parts of the day,
 * whoever's in play and whether or not the grimoire is showing. They always ask who's using it,
 * so anyone can be bluffing, and the buttons say nothing about who's who.
 */
function DayTools({
  state,
  onPickTool,
}: {
  state: GameState;
  onPickTool: (kind: DayTool) => void;
}) {
  const tools = dayToolsOnScript(state);
  if (tools.length === 0) return null;
  return (
    <div className="day-tools">
      {tools.map((t) => (
        <button key={t.kind} onClick={() => onPickTool(t.kind)}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

function DayActions({
  execution,
  linked,
  state,
  actors,
  day,
  onAction,
  onMatron,
  onJoin,
  onFabled,
}: {
  state: GameState;
  actors: DayActors;
  execution: React.ReactNode;
  linked: readonly { kind: string; actorId?: string | undefined }[];
  day: number;
  onAction: (start: ActionStart) => void;
  onMatron: (actor: PlayerId) => void;
  onJoin: () => void;
  onFabled: () => void;
}) {
  const open = state.nominationsOpen;
  const today = deathsDuring(state, { kind: 'day', day });
  const name = (id: PlayerId) => state.players[id]?.name ?? '?';
  const summary = [
    ...state.pardons
      .filter((p) => p.day === day)
      .map((p) => `Judge blocked ${name(p.nomineeId)}’s execution`),
    ...state.executions
      .filter((e) => e.day === day && !e.died && !e.seeming)
      .map((e) =>
        state.players[e.playerId]?.alive
          ? `${name(e.playerId)} executed (survived)`
          : `${name(e.playerId)} executed (already dead)`,
      ),
    ...today.map(
      (d) => `${name(d.playerId)} ${CAUSE[d.cause]}${d.seeming ? ' (appears dead)' : ''}`,
    ),
  ].filter(Boolean);

  return (
    <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <strong>What happened today?</strong>
      {summary.length > 0 && (
        <span className="muted" style={{ fontSize: '0.9rem' }}>
          So far: <RichText text={summary.join(' · ')} state={state} />.
        </span>
      )}
      <div className="action-grid">
        {execution}
        {actors.slayers
          .filter((p) => !linked.some((a) => a.kind === 'slayer' && a.actorId === p.id))
          .map((actor) => (
            <button
              key={'slayer-' + actor.id}
              onClick={() => onAction({ kind: 'slayer', actorId: actor.id })}
            >
              Slayer shot
              <br />
              <RichText text={playerLabel(state, actor.id)} state={state} />
            </button>
          ))}
        {open &&
          actors.virgins
            .filter((p) => !linked.some((a) => a.kind === 'virgin' && a.actorId === p.id))
            .map((actor) => (
              <button
                key={'virgin-' + actor.id}
                onClick={() => onAction({ kind: 'virgin', actorId: actor.id })}
              >
                Virgin nominated
                <br />
                <RichText text={playerLabel(state, actor.id)} state={state} />
              </button>
            ))}
        {open && actors.gunslinger && (
          <button onClick={() => onAction({ kind: 'gunslinger', actorId: actors.gunslinger!.id })}>
            Gunslinger shot
          </button>
        )}
        {actors.travellers.length > 0 && (
          <button onClick={() => onAction({ kind: 'exile' })}>Exile</button>
        )}
        {open && actors.cursed.length > 0 && (
          <button onClick={() => onAction({ kind: 'witch' })}>Cursed player nominated</button>
        )}
        {actors.moonchild && !linked.some((a) => a.kind === 'moonchild') && (
          <button onClick={() => onAction({ kind: 'moonchild', actorId: actors.moonchild!.id })}>
            Moonchild chooses ({actors.moonchild.name})
          </button>
        )}
        {actors.klutz && (
          <button onClick={() => onAction({ kind: 'klutz', actorId: actors.klutz!.id })}>
            Klutz chooses ({actors.klutz.name})
          </button>
        )}
        {actors.matron && (
          <button onClick={() => onMatron(actors.matron!.id)}>Matron swaps seats</button>
        )}
        {open && actors.judge && (
          <button
            onClick={() =>
              onAction({
                kind: 'judge',
                actorId: actors.judge!.id,
                verdict: 'fail',
                playerId: currentNomination(state)?.nomineeId,
              })
            }
          >
            Judge blocks execution
          </button>
        )}
        {doomsayerCallers(state).length > 0 && (
          <button onClick={() => onAction({ kind: 'doomsayer' })}>Doomsayer call</button>
        )}
        <FiddlerButton />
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
  gangster: 'killed by the Gangster',
  doomsayer: 'died by Doomsayer',
  hellslibrarian: 'died by Hell’s Librarian',
  gnome: 'killed by the Gnome',
  witch: 'died (cursed by the Witch)',
  assassin: 'died',
  left: 'left the game',
  demon: 'died',
  other: 'died',
};

/**
 * Ends the day. If someone wins at dusk (the Vortox with no execution, or the Mayor with 3
 * alive), that ends the game. While the grimoire is hidden the button gives nothing away: if a
 * win or Butcher turn is waiting, it shows the grimoire and the warning first.
 */
function EndDay({
  state,
  day,
  hidden,
  hasButcherTurn,
  moonchild,
  recordChoice,
  onReveal,
}: {
  state: GameState;
  day: number;
  hidden: boolean;
  hasButcherTurn: boolean;
  moonchild: DayActors['moonchild'];
  recordChoice: (id: string) => void;
  onReveal: () => void;
}) {
  const { dispatch } = useGame();
  const modern = useRedesign();
  const [confirming, setConfirming] = useState(false);
  const win = duskWin(state, day);
  const owed = bishopOwed(state);
  if (hidden) {
    return (
      <button
        className="primary"
        onClick={() =>
          win || owed || hasButcherTurn || moonchild
            ? onReveal()
            : dispatch({ type: 'NightStarted', night: day + 1 })
        }
      >
        End the day
      </button>
    );
  }
  if (moonchild && !win)
    return (
      <section className="notice warning">
        <p>
          Before night {day + 1}, record {moonchild.name}’s public Moonchild choice.
        </p>
        <button className="primary" onClick={() => recordChoice(moonchild.id)}>
          Record choice
        </button>
      </section>
    );
  if (owed)
    return (
      <p className="notice warning">
        Before ending the day, nominate at least one <strong>{owed} player</strong> for the Bishop.{' '}
        {tracksNominations(state)
          ? 'Record the nomination above.'
          : 'Tap “Mark as done” in the Bishop reminder once you have.'}
      </p>
    );
  if (modern && win) {
    return (
      <>
        <button className="primary day-finish" onClick={() => setConfirming(true)}>
          End the day <Icon name="arrow" />
        </button>
        {confirming && (
          <Sheet title="End the day" label="End the day" onClose={() => setConfirming(false)}>
            <DuskOutcome
              win={win}
              day={day}
              confirm={() => dispatch({ type: 'GameEnded', ...win })}
            >
              <RichText text={win.reason} state={state} />
            </DuskOutcome>
          </Sheet>
        )}
      </>
    );
  }
  if (win) {
    return (
      <>
        <p className="notice warning">
          Ending the day now means {win.winner} wins: <RichText text={win.reason} state={state} />
        </p>
        <button className="primary" onClick={() => dispatch({ type: 'GameEnded', ...win })}>
          End the day: {win.winner} wins
        </button>
      </>
    );
  }
  return (
    <button
      className={modern ? 'primary day-finish' : 'primary'}
      onClick={() => dispatch({ type: 'NightStarted', night: day + 1 })}
    >
      {modern ? (
        <>
          End the day <Icon name="arrow" />
        </>
      ) : (
        'End the day: start night ' + (day + 1)
      )}
    </button>
  );
}
const actionNames: Record<ActionStart['kind'], string> = {
  virgin: 'Virgin nominated',
  slayer: 'Slayer shot',
  execute: 'Execution',
  death: 'Someone died',
  leave: 'Someone left',
  exile: 'Exile',
  klutz: 'Klutz choice',
  moonchild: 'Moonchild choice',
  doomsayer: 'Doomsayer call',
  witch: 'Cursed nomination',
  judge: 'Judge ruling',
  gunslinger: 'Gunslinger shot',
  beggar: 'Beggar gift',
  cacklejack: 'Cacklejack',
  gangster: 'Gangster deal',
  gnome: 'Gnome kill',
};
