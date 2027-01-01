import { GameHeader } from '../../components/GameHeader';
import { Icon } from '../../components/LineIcon';
import { useRedesign } from '../../redesign';
import { DesignSwitch } from '../../components/DesignSwitch';
import { knavesIssue } from '../../../engine/characters/storyteller/knaves';
import { useEffect, useMemo, useState } from 'react';
import { CharacterGrid } from '../../components/CharacterGrid';
import { PairNames } from '../game/Revolutionary';
import { usePlayerPhotos } from '../../../app/friends';
import { useGameStore } from '../../../app/gameStore';
import { handoutFor, useHandout, type HandoutState } from '../../../app/handout';
import { bagForGame, usePreparedBags } from '../../../app/preparedBags';
import { NotOpened } from '../game/NotOpened';
import { StartNightOne } from '../setup/StartNightOne';
import { useNavigation } from '../../../app/navigation';
import { useSettings } from '../../../app/settings';
import { storytellerEvents, useGameStoryteller } from '../../../app/storyteller';
import { getCharacter } from '../../../data/characters';
import { gameScript } from '../../../engine/setup/bootlegger';
import type { Alignment } from '../../../engine/model/types';
import {
  handoutOrder,
  assignedByGardener,
  readyForHandout,
  drawingPair,
  canCarryOn,
  individualDrawSide,
  partnerTokens,
  givePartnerToken,
  pairDrawProblem,
  canReroll,
  handOutDraw,
  handOutReroll,
  rerollsLeft,
  shownTo,
} from '../../../engine/setup/handout';
import { travellerGivenTo, travellersInBag } from '../../../engine/setup/travellers';
import { Avatar } from '../../components/Avatar';
import { CharacterToken } from '../../components/CharacterToken';
import { HoldButton } from '../../components/HoldButton';
import { PlayerMode } from '../night/PlayerMode';
import { GrimoireView } from '../../components/GrimoireView';
import { IssueList } from '../../components/IssueList';
import { hasBlockingIssues, validateSetup } from '../../../engine/setup/validate';
import { PrepStep } from '../setup/PrepStep';
import { TravellersToCome } from '../setup/TravellerAlignments';
import { useSetup } from '../setup/useSetup';
import { hiddenIdentities } from '../../../engine/selectors/storyteller';
import { RoleSpinner } from './RoleSpinner';

/**
 * Handing out characters on the phone: players come up clockwise from the Storyteller, each taps
 * to see a character drawn from those left (or the Traveller that's for them), hides it and hands
 * the phone back. Optional: the physical bag works just as well.
 */
export function HandoutScreen({ gameId }: { gameId: string }) {
  const loadedId = useGameStore((s) => s.state?.id);
  const open = useGameStore((s) => s.open);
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

  // A player might be holding the phone: no way back to the Storyteller's screens from here.
  if (missing) return <NotOpened why={missing} />;
  if (loadedId !== gameId) {
    return (
      <main className="screen">
        <p className="muted">Loading…</p>
      </main>
    );
  }
  return <Handout gameId={gameId} />;
}

function DealHeader({
  title,
  back,
  backLabel = 'Back',
}: {
  title: string;
  back: () => void;
  backLabel?: string;
}) {
  const { script } = useSetup();
  return useRedesign() ? (
    <GameHeader
      title={title}
      script={script.name}
      back={back}
      backLabel={backLabel}
      tools={<DesignSwitch />}
    />
  ) : (
    <header className="screen-header">
      <button className="back-button" onClick={back} aria-label={backLabel}>
        ‹
      </button>
      <h1 className="grow">{title}</h1>
      <DesignSwitch />
    </header>
  );
}

function Handout({ gameId }: { gameId: string }) {
  const modern = useRedesign();
  const state = useGameStore((s) => s.state)!;
  const dispatch = useGameStore((s) => s.dispatch);
  const stored = useHandout((s) => s.progress);
  const save = useHandout((s) => s.set);
  const { replace, setLocked } = useNavigation();
  const storyteller = useGameStoryteller(state);
  const storytellerName = storyteller?.name || 'the Storyteller';
  const revealStyle = useSettings((s) => s.revealStyle);
  const setRevealStyle = useSettings((s) => s.setRevealStyle);
  const handoutPass = useSettings((s) => s.handoutPass);
  const setHandoutPass = useSettings((s) => s.setHandoutPass);
  const gardener = assignedByGardener(state);
  const passAlong = gardener || handoutPass === 'clockwise';
  const invalidAssignments = useMemo(
    () => gardener && !readyForHandout(state, validateSetup(state, gameScript(state))),
    [gardener, state],
  );
  const [spun, setSpun] = useState(false);
  const progress = handoutFor(stored, gameId);
  const { seat, stage } = progress;
  const pair = drawingPair(state);
  const partnerDraws = pair && !travellerGivenTo(state, pair[1]);
  const askPartnerDraw = partnerDraws && seat === 0;
  const manualPartner = partnerDraws && progress.partnerDraw !== 'random';
  const takeBack = manualPartner && seat === 0;
  const seats = handoutOrder(state);
  const seatNumber = state.seats.indexOf(seats[seat] ?? null) + 1;
  const drawProblem = seat === 0 ? (knavesIssue(state) ?? pairDrawProblem(state)) : null;
  const canStart = !drawProblem && (!askPartnerDraw || !!progress.partnerDraw);
  const player = state.players[seats[seat] ?? ''];
  const photos = usePlayerPhotos(player ? [player] : []);
  /** Who's next, by name: "Mia", or "seat 3" if nobody's there. */
  const who = player ? player.name : `seat ${seat + 1}`;
  const set = (patch: Partial<HandoutState>) => save({ ...progress, ...patch });
  /** What each player has put back by re-rolling (a house rule), this time round. */
  const putBack = progress.putBack ?? {};
  /** What each player has seen, with what the one in this seat has now (just drawn). */
  const shownSoFar = (): Pick<HandoutState, 'shown'> => {
    const now = useGameStore.getState().state ?? state;
    const id = handoutOrder(now)[seat];
    const showing = shownTo(now, seat);
    if (!progress.shown || !id || !showing) return {};
    return { shown: { ...progress.shown, [id]: showing } };
  };

  // Every character on the script except the Drunk and the Lunatic (whom nobody is ever shown),
  // in or out of play, and any Traveller that's for whoever draws it: the same for everyone, so
  // the spinner gives nothing away.
  const spinChoices = useMemo(
    () => [
      ...gameScript(state)
        .characterIds.filter((id) => id !== 'drunk' && id !== 'lunatic')
        .map(getCharacter),
      ...travellersInBag(state).filter((t) => !state.travellerPlans[t.id]?.playerId),
    ],
    [state],
  );

  const locked = hiddenIdentities(state) || (stage !== 'menu' && stage !== 'done');
  useEffect(() => {
    setLocked(locked);
  }, [locked, setLocked]);
  useEffect(() => () => setLocked(false), [setLocked]);

  const toGrimoire = () => replace({ name: 'setup', gameId, step: 'grimoire' });
  /** Everyone has a character and the Storyteller has the phone: seats and characters are set. */
  const finish = () => {
    setSpun(false);
    if (!state.handedOut) dispatch({ type: 'CharactersHandedOut' });
    set({ stage: 'done', again: false });
  };
  /** The Storyteller has the phone back: the next seat, or done. */
  const next = () => {
    setSpun(false);
    if (seat + 1 < seats.length) {
      set({
        seat: seat + 1,
        stage: takeBack ? 'menu' : passAlong ? 'pass' : 'reveal',
        again: false,
      });
    } else {
      finish();
    }
  };
  /** The player hid their character: back to the Storyteller, or on round the table. */
  const hide = () => {
    setSpun(false);
    if (!passAlong || progress.again || takeBack) {
      set({ stage: 'handback' });
    } else if (seat + 1 < seats.length) {
      set({ seat: seat + 1, stage: 'pass', again: false });
    } else {
      set({ stage: 'returning', again: false });
    }
  };
  /** Draws this seat's character (unless it's being shown again) and shows it. */
  const reveal = () => {
    if (!progress.again && !(manualPartner && seat === 1)) {
      const events = handOutDraw(state, seat);
      if (events.length > 0) dispatch(...events);
    }
    setSpun(false);
    set({ stage: 'shown', ...shownSoFar() });
  };

  if (hiddenIdentities(state))
    return (
      <PlayerMode
        message="Hand the phone back to the Storyteller."
        onStorytellerUnlock={toGrimoire}
      />
    );
  if (state.phase.kind !== 'setup') {
    return (
      <main className="screen">
        <p className="card">This game has started, so characters can't be handed out any more.</p>
        <button onClick={toGrimoire}>Back</button>
      </main>
    );
  }

  // A legacy random deal or edited assignment must return to the Storyteller privately.
  if (
    stage !== 'done' &&
    (gardener !== !!progress.assigned ||
      (gardener &&
        (invalidAssignments ||
          !player ||
          !progress.shown ||
          !canCarryOn(state, seat, progress.shown))))
  ) {
    return (
      <PlayerMode
        message="Hand the phone back to the Storyteller."
        onStorytellerUnlock={toGrimoire}
      />
    );
  }

  // A saved handoff from before the draw question can reopen on a player's phone.
  // Return privately to setup before revealing anyone's token.
  if (
    (stage === 'reveal' || stage === 'pass') &&
    (drawProblem ||
      (pair && (!state.revolutionaryDraw || (seat === 1 && partnerTokens(state).length === 0))))
  ) {
    return (
      <PlayerMode
        message="Hand the phone back to the Storyteller."
        onStorytellerUnlock={toGrimoire}
      />
    );
  }

  if (stage === 'reveal') {
    return (
      <PlayerMode
        title={player ? player.name : `Seat ${seatNumber}`}
        message={progress.again ? 'Tap to see your character again' : 'Tap to see your character'}
        onStorytellerUnlock={() => set({ stage: 'menu' })}
        holdLabel="Storyteller: hold for options"
      >
        <button className="primary reveal-button" onClick={reveal}>
          Show me
        </button>
        <div className="muted" style={{ fontSize: '0.95rem' }}>
          Keep it secret: don't let anyone else see the screen.
        </div>
      </PlayerMode>
    );
  }

  if (stage === 'pass') {
    // Passed hand to hand: a press-and-hold, so nobody shows it by accident on the way.
    return (
      <PlayerMode
        title={`Seat ${seatNumber}`}
        message={
          pair ? `Pass the phone to ${who}` : `Pass the phone to ${who} (the next player clockwise)`
        }
        onStorytellerUnlock={() => set({ stage: 'menu' })}
        holdLabel="Storyteller: hold for options"
      >
        <HoldButton
          className="big"
          label={`${player ? player.name : `Seat ${seatNumber}`}: press and hold to see your character`}
          onComplete={reveal}
        />
        <div className="muted" style={{ fontSize: '0.95rem', maxWidth: 360 }}>
          Only {player ? player.name : `the player in seat ${seat + 1}`}: hold the button for a
          second. Keep the screen hidden from everyone else.
        </div>
      </PlayerMode>
    );
  }

  if (stage === 'returning') {
    return (
      <PlayerMode onStorytellerUnlock={finish}>
        <div className="player-message">Everyone has their character.</div>
        <div className="player-message" style={{ color: 'var(--text-muted)' }}>
          Pass the phone back to {storytellerName}.
        </div>
      </PlayerMode>
    );
  }

  if (stage === 'shown' && player?.believedCharacterId) {
    // The Drunk sees the Townsfolk they think they are.
    const character = getCharacter(player.believedCharacterId);
    const isTraveller = character.team === 'traveller';
    const given = travellerGivenTo(state, player.id) === character.id;
    // No wheel for a Traveller that was given to them: it's not a draw.
    const instant =
      gardener ||
      revealStyle === 'instant' ||
      progress.again ||
      given ||
      (manualPartner && seat === 1);
    const ready = instant || spun;
    // Re-rolls (a house rule): put this one back and draw one they haven't had.
    const mine = putBack[player.id] ?? [];
    const had = [...mine, character.id];
    const left = rerollsLeft(state, player.id, mine);
    const rerollable = left > 0 && canReroll(state, seat, had);
    const reroll = () => {
      const events = handOutReroll(state, seat, had);
      if (events.length === 0) return;
      dispatch(...events);
      setSpun(false);
      // A new draw, so it spins again (even if this was being shown again).
      set({ again: false, putBack: { ...putBack, [player.id]: had }, ...shownSoFar() });
    };
    return (
      <PlayerMode
        title="You are"
        footer={
          ready && (
            <>
              <button className="primary" style={{ minHeight: 56 }} onClick={hide}>
                {passAlong && !progress.again && !takeBack && seat + 1 < seats.length
                  ? 'Hide it, then pass it on'
                  : 'Hide it'}
              </button>
              {rerollable && (
                <button style={{ minHeight: 56 }} onClick={reroll}>
                  Re-roll ({left} left)
                </button>
              )}
            </>
          )
        }
      >
        {instant ? (
          <div className="role-spinner landed">
            <CharacterToken character={character} size={170} />
            <div className="player-name-big">{character.name}</div>
          </div>
        ) : (
          // A fresh wheel for each draw.
          <RoleSpinner
            key={mine.length}
            choices={spinChoices}
            target={character}
            onDone={() => setSpun(true)}
          />
        )}
        {ready && isTraveller && (
          <TravellerSide
            name={character.name}
            side={player.travellerAlignment}
            storytellerName={storyteller?.name || 'The Storyteller'}
          />
        )}
        {ready && (
          <div
            className="player-message"
            style={{ fontSize: isTraveller ? '0.95rem' : '1.05rem', maxWidth: 420 }}
          >
            {character.ability}
          </div>
        )}
        {ready && left > 0 && !rerollable && (
          <div className="muted" style={{ fontSize: '0.95rem' }}>
            No re-roll: there's nothing left to draw that you haven't had.
          </div>
        )}
      </PlayerMode>
    );
  }

  if (stage === 'shown' || stage === 'handback') {
    return (
      <PlayerMode onStorytellerUnlock={next} holdLabel="Storyteller: hold for the next player">
        <div className="player-message">Thank you.</div>
        <div className="player-message" style={{ color: 'var(--text-muted)' }}>
          Hand the phone back to the Storyteller.
        </div>
      </PlayerMode>
    );
  }

  if (stage === 'done') {
    return (
      <ReadyForNight1
        onBack={toGrimoire}
        onStart={() => {
          save(null);
          dispatch(...storytellerEvents(state, storyteller), { type: 'NightStarted', night: 1 });
          // Only now is the prepared bag used up.
          usePreparedBags.getState().startedWith(state);
          replace({ name: 'game', gameId });
          window.scrollTo(0, 0);
        }}
      />
    );
  }

  if (pair && manualPartner && seat === 1) {
    const holders = partnerTokens(state);
    const first = state.players[pair[0]]!;
    return (
      <main className={modern ? 'screen redesigned design-bag setup-flow deal-flow' : 'screen'}>
        <DealHeader title="Revolutionary" back={toGrimoire} />
        <div className="notice info">
          <PairNames ids={[first.id]} /> drew the {getCharacter(first.characterId!).name}. Choose a
          token on the same team for <PairNames ids={[pair[1]]} />.
        </div>
        <p className="muted">Keep this screen private. Tap a token, then pass the phone.</p>
        {holders.length === 0 ? (
          <p className="notice warning">
            No matching token remains. Go back and check the Traveller assignments.
          </p>
        ) : (
          <CharacterGrid
            choices={[...new Set(holders.map((p) => p.characterId!))].map((id) => ({
              character: getCharacter(id),
            }))}
            onPick={(c) => {
              const events = givePartnerToken(
                state,
                holders.find((p) => p.characterId === c.id)!.id,
              );
              if (events.length) dispatch(...events);
              set({ stage: 'reveal', again: false });
            }}
          />
        )}
      </main>
    );
  }

  // The Storyteller's options for the next seat.
  const sided = seats.slice(seat).flatMap((id) => {
    const p = id ? state.players[id] : undefined;
    const side = p && !travellerGivenTo(state, p.id) ? individualDrawSide(state, p.id) : undefined;
    return p && side ? [`${p.name} (${side})`] : [];
  });
  const rerollers = seats.slice(seat).flatMap((id) => {
    const p = id ? state.players[id] : undefined;
    const n = p ? rerollsLeft(state, p.id, putBack[p.id] ?? []) : 0;
    return p && n > 0 ? [`${p.name}${n > 1 ? ` (${n} times)` : ''}`] : [];
  });
  return (
    <main className={modern ? 'screen redesigned design-bag setup-flow deal-flow' : 'screen'}>
      <DealHeader title="Hand out characters" back={toGrimoire} />
      <section
        className="card deal-person"
        style={{ display: 'flex', flexDirection: 'column', gap: 6 }}
      >
        <div className={modern ? 'setup-rule' : 'muted'}>
          {gardener ? 'Gardener · Seat' : pair ? 'Draw' : 'Seat'} {seat + 1} of {seats.length}
        </div>
        {modern && (
          <div className="deal-progress" aria-hidden="true">
            {seats.map((_, i) => (
              <i key={i} className={i === seat ? 'here' : i < seat ? 'past' : ''} />
            ))}
          </div>
        )}
        {seat === 0 && player ? (
          <div className="row" style={{ gap: 12 }}>
            <Avatar
              name={player.name}
              {...(photos[player.id] && { photo: photos[player.id] })}
              size={56}
            />
            <div className="grow" style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <strong style={{ fontSize: '1.3rem' }}>First: {player.name}</strong>
              {(!modern || pair) && (
                <span style={{ fontSize: '0.95rem' }}>
                  {pair
                    ? state.revolutionaryDraw === 'random'
                      ? 'The first token sets the team.'
                      : state.revolutionaryDraw
                        ? `Both draw ${state.revolutionaryDraw}.`
                        : 'The first Revolutionary.'
                    : 'The first person clockwise from you, ' + storytellerName + '.'}
                </span>
              )}
            </div>
          </div>
        ) : (
          <strong className="row" style={{ fontSize: '1.3rem', gap: 10 }}>
            Next:{' '}
            {player ? (
              <>
                <Avatar
                  name={player.name}
                  {...(photos[player.id] && { photo: photos[player.id] })}
                  size={modern ? 56 : 36}
                />
                {player.name}
              </>
            ) : (
              `seat ${seat + 1}`
            )}
          </strong>
        )}
        <span className="muted" style={{ fontSize: '0.9rem' }}>
          {gardener
            ? 'The phone will show the character you assigned, then pass clockwise.'
            : pair
              ? 'Follow the names on screen.'
              : modern
                ? passAlong
                  ? `Starting clockwise from ${storytellerName}, each player holds to reveal their character, hides it and passes the phone on.`
                  : `Starting clockwise from ${storytellerName}, each player taps to reveal their character, hides it and hands the phone back.`
                : passAlong
                  ? `The phone goes round clockwise from ${storytellerName}. Each player holds a button to see a character drawn from the ones left, hides it and passes it on.`
                  : `Players come up clockwise from ${storytellerName}. Each taps to see a character drawn from the ones left, hides it and hands the phone back.`}
        </span>
        {sided.length > 0 && (
          <span className="muted" style={{ fontSize: '0.9rem' }}>
            Set to good or evil: {sided.join(', ')}.
          </span>
        )}
        {rerollers.length > 0 && (
          <span className="muted" style={{ fontSize: '0.9rem' }}>
            Can re-roll: {rerollers.join(', ')}.
          </span>
        )}
      </section>
      {!gardener && <TravellersToCome from={seat} />}
      {drawProblem && <div className="notice warning">{drawProblem}</div>}
      {pair && askPartnerDraw && (
        <>
          <div className="section-title" style={{ margin: 0 }}>
            Second character · <PairNames ids={[pair[1]]} />
          </div>
          <div className="segmented" role="group" aria-label="Second character">
            <button
              aria-pressed={progress.partnerDraw === 'random'}
              onClick={() => set({ partnerDraw: 'random' })}
            >
              Random
            </button>
            <button
              aria-pressed={progress.partnerDraw === 'manual'}
              onClick={() => set({ partnerDraw: 'manual' })}
            >
              I’ll choose
            </button>
          </div>
          <small className="muted">
            {progress.partnerDraw === 'manual'
              ? 'Take the phone back after the first draw and pick a matching character.'
              : 'Random draws from the remaining characters on the same team.'}
          </small>
        </>
      )}
      {!gardener && (
        <>
          <div className="section-title" style={{ margin: 0 }}>
            After each player
          </div>
          <div
            className="segmented"
            role="group"
            aria-label="Where the phone goes after each player"
          >
            <button aria-pressed={!passAlong} onClick={() => setHandoutPass('storyteller')}>
              Back to me
            </button>
            <button aria-pressed={passAlong} onClick={() => setHandoutPass('clockwise')}>
              Pass it on
            </button>
          </div>
          <div className="section-title" style={{ margin: 0 }}>
            The reveal
          </div>
          <div className="segmented" role="group" aria-label="How the character appears">
            <button aria-pressed={revealStyle === 'spin'} onClick={() => setRevealStyle('spin')}>
              Spin
            </button>
            <button
              aria-pressed={revealStyle === 'instant'}
              onClick={() => setRevealStyle('instant')}
            >
              Instant
            </button>
          </div>
        </>
      )}
      <button
        className="primary"
        disabled={!canStart}
        onClick={() => set({ stage: passAlong && !pair ? 'pass' : 'reveal', again: false })}
        style={{ minHeight: 56, opacity: canStart ? 1 : 0.5 }}
      >
        {modern && <Icon name="phone" />}Hand the phone to {who}
      </button>
      {seat > 0 && (
        <button onClick={() => set({ seat: seat - 1, stage: 'reveal', again: true })}>
          Show seat {state.seats.indexOf(seats[seat - 1] ?? null) + 1} their character again
        </button>
      )}
      <button className={modern ? 'setup-link' : undefined} onClick={toGrimoire}>
        Stop for now
      </button>
    </main>
  );
}

/**
 * What else a Traveller needs to know: which side they're on (if that's been decided), and that
 * it's their secret, though everyone's told which Traveller they are.
 */
function TravellerSide({
  name,
  side,
  storytellerName,
}: {
  name: string;
  side: Alignment | null;
  storytellerName: string;
}) {
  return (
    <div className="traveller-told">
      {side && (
        <div className={`player-message ${side}-text`}>
          You are {side} {side === 'good' ? '👍' : '👎'}
        </div>
      )}
      <div className="muted">
        Everyone will know you're the {name}
        {side ? `, but not that you're ${side}.` : '.'}
        {side === 'evil' && " You'll see who the Demon is tonight."}
        {!side && ` ${storytellerName} will tell you in private if you're good or evil.`}
      </div>
    </div>
  );
}

/**
 * After handing out: the grimoire to look over (seats and characters are set now), anything left
 * to prepare for night 1, and straight into the night.
 */
function ReadyForNight1({ onBack, onStart }: { onBack: () => void; onStart: () => void }) {
  const modern = useRedesign();
  const { state, issues } = useSetup();
  const prepared = usePreparedBags((s) => s.bags);
  const loadPrepared = usePreparedBags((s) => s.load);
  useEffect(() => {
    if (prepared === null) void loadPrepared();
  }, [prepared, loadPrepared]);
  const fromBag = bagForGame(prepared, state) !== undefined;
  const blocked = hasBlockingIssues(issues);
  // The prep cards (red herring and bluffs too) show their own issues.
  const others = issues.filter(
    (i) => i.section !== 'prep' && i.topic !== 'bluffs' && i.topic !== 'fortuneteller',
  );
  return (
    <main className={modern ? 'screen redesigned design-bag setup-flow deal-flow' : 'screen'}>
      <DealHeader title="Ready for night 1" back={onBack} backLabel="Back to setup" />
      {modern ? (
        <details className="dealt-seats">
          <summary>
            <Icon name="book" />
            Review seats and characters <Icon name="down" />
          </summary>
          <GrimoireView state={state} bluffs="none" />
        </details>
      ) : (
        <>
          <p className="notice ok">
            Everyone has their character, at the right seat. Here's the grimoire.
          </p>
          <GrimoireView state={state} bluffs="none" />
        </>
      )}
      <PrepStep />
      <IssueList issues={others} />
      {fromBag && (
        <p className="muted" style={{ margin: 0, fontSize: '0.9rem' }}>
          Starting takes{' '}
          {state.preparedBagBy ? `${state.preparedBagBy.name}'s bag` : 'the prepared bag'} off the
          saved bags.
        </p>
      )}
      <StartNightOne onStart={onStart} blocked={blocked} />
    </main>
  );
}
