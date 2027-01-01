import { hiddenIdentities } from '../../../engine/selectors/storyteller';
import { useState } from 'react';
import { usePlayerPhotos } from '../../../app/friends';
import { newHandout, useHandout } from '../../../app/handout';
import { useNavigation } from '../../../app/navigation';
import { Icon } from '../../components/LineIcon';
import { useRedesign } from '../../redesign';
import { useGameStoryteller, useGameStorytellerName } from '../../../app/storyteller';
import { getCharacter } from '../../../data/characters';
import type { GameEvent } from '../../../engine/model/events';
import { seatedPlayers } from '../../../engine/selectors/players';
import {
  assignedByGardener,
  canCarryOn,
  drawingPair,
  individualDrawSide,
  readyForPairDraw,
  readyForHandout,
  placeToken,
  rerollsLeft,
} from '../../../engine/setup/handout';
import { RevolutionaryPairing } from '../game/Revolutionary';
import { revolutionaryPair } from '../../../engine/characters/storyteller/revolutionary';
import { travellerGivenTo } from '../../../engine/setup/travellers';
import { andList } from '../../andList';
import { GrimoireView } from '../../components/GrimoireView';
import { IssueList } from '../../components/IssueList';
import { SeatCircle, type SeatView } from '../../components/SeatCircle';
import { storytellerSlotFor } from '../../components/seatLayout';
import { grimoireSeat } from '../../components/grimoireSeat';
import { SeatSheet } from './SeatSheet';
import { TravellerAlignments, TravellersToCome } from './TravellerAlignments';
import { useSetup } from './useSetup';

/** What a drag moves: the person (their token stays at the seat) or the token (person stays). */
type DragMode = 'people' | 'roles';

/**
 * The two parts of the step: seating people (names only), then the characters (handed out on
 * the phone, or placed by dragging). Remembered per game while the app is open.
 */
type Stage = 'seats' | 'roles';
const stageByGame = new Map<string, Stage>();

/**
 * The grimoire. First everyone is put where they really sit (names only), and the Storyteller
 * where they sit. Then the characters: handed out on the phone (which fixes them at their seats)
 * or dragged to who really has them.
 */
export function GrimoireStep({ onNext }: { onNext: () => void }) {
  const { state } = useSetup();
  if (state.handedOut && !hiddenIdentities(state)) return <HandedOutGrimoire onNext={onNext} />;
  return <ArrangeGrimoire onNext={onNext} />;
}

/** After handing out on the phone: seats and characters are set; it's just for looking. */
function HandedOutGrimoire({ onNext }: { onNext: () => void }) {
  const { state, issues } = useSetup();
  return (
    <>
      <p className="notice ok">
        {assignedByGardener(state)
          ? 'Gardener assignments are set. Undo to change them.'
          : "Characters were handed out on the phone, so everyone's seat and character are set. (Undo if something went wrong.)"}
      </p>
      <GrimoireView state={state} bluffs="none" />
      <RevolutionaryPairing />
      <TravellerAlignments />
      <IssueList issues={issues.filter((i) => i.section === 'grimoire')} />
      <button className="primary" onClick={onNext}>
        Next: Night 1
      </button>
    </>
  );
}

function ArrangeGrimoire({ onNext }: { onNext: () => void }) {
  const { state, issues, dispatch } = useSetup();
  const modern = useRedesign();
  const host = useGameStoryteller(state);
  const storytellerName = useGameStorytellerName(state);
  const [sheetFor, setSheetFor] = useState<number | null>(null);
  const [requestedStage, setStageState] = useState<Stage>(stageByGame.get(state.id) ?? 'seats');
  const tor = hiddenIdentities(state);
  const gardener = !tor && assignedByGardener(state);
  const fixed = tor || gardener;
  const readyToDeal = readyForPairDraw(state);
  const stage = readyToDeal ? requestedStage : 'seats';
  const [dragMode, setMode] = useState<DragMode>('roles');
  const mode = fixed ? 'roles' : dragMode;
  const seats = state.seats;
  const photos = usePlayerPhotos(Object.values(state.players));
  const setStage = (next: Stage) => {
    stageByGame.set(state.id, next);
    setStageState(next);
    window.scrollTo(0, 0);
  };

  const dropSeat = (from: number, to: number) => {
    const a = seats[from];
    const b = seats[to];
    if (!a) return;
    const events: GameEvent[] = [];
    if (stage === 'seats') {
      // Just the people: characters aren't shown yet, so they simply go with them.
      const next = [...seats];
      [next[from], next[to]] = [b ?? null, a];
      events.push({ type: 'SeatsArranged', seats: next });
    } else if (mode === 'people') {
      // The people swap seats; each seat keeps its token, so the characters swap too.
      const next = [...seats];
      [next[from], next[to]] = [b ?? null, a];
      events.push({ type: 'SeatsArranged', seats: next });
      // A Traveller that was given to someone is theirs wherever they sit, so it goes with them.
      const theirs = travellerGivenTo(state, a) ?? (b && travellerGivenTo(state, b));
      if (b && !theirs) events.push({ type: 'CharactersSwapped', playerIds: [a, b] });
    } else if (b) {
      events.push(...placeToken(state, a, b));
    }
    if (events.length > 0) dispatch(...events);
  };

  /**
   * Moves the Storyteller round the circle, and everyone turns with them: nobody's neighbours
   * change (the Storyteller's included). To sit the Storyteller between other people, move the
   * people.
   */
  const moveStoryteller = (toSlot: number) => {
    if (toSlot === storytellerSlotFor(seats.length, state.storytellerSlot)) return;
    dispatch({ type: 'StorytellerPositioned', slot: toSlot });
  };

  if (seats.length === 0) {
    return (
      <p className="card" style={{ margin: 0 }}>
        Nobody's playing yet. Choose who's playing tonight on the home screen, then start a new
        game.
      </p>
    );
  }

  const views: SeatView[] = seats.map((id, i) => {
    if (!id) return { key: `empty-${i}`, seatNumber: i + 1 };
    // Seating people: names (and photos) only, no characters yet, but for a Traveller that's been
    // given to someone (everyone will know that anyway). And who can re-roll when they're handed
    // out (a house rule).
    const traveller = travellerGivenTo(state, id);
    const rerolls = rerollsLeft(state, id, []);
    const side = individualDrawSide(state, id);
    const houseRules = [
      side?.toUpperCase(),
      rerolls > 0 && `RE-ROLL${rerolls > 1 ? ` ×${rerolls}` : ''}`,
    ].filter(Boolean);
    const badge = traveller ? (
      <span className={`seat-badge traveller${seats.length > 12 ? ' small' : ''}`}>
        {getCharacter(traveller).name.toUpperCase()}
      </span>
    ) : houseRules.length > 0 ? (
      <span className={`seat-badge ${side ?? 'reroll'}`}>{houseRules.join(' · ')}</span>
    ) : null;
    return stage === 'seats'
      ? {
          key: id,
          name: state.players[id]!.name,
          seatNumber: i + 1,
          ...(photos[id] && { photo: photos[id] }),
          ...(!tor && badge && { badge }),
        }
      : grimoireSeat(state.players[id]!, i, state);
  });
  const draggingPeople = stage === 'seats' || mode === 'people';
  /** "Mia (the Scapegoat)": people whose Traveller goes wherever they do. */
  const keeping = seatedPlayers(state).flatMap((p) => {
    const traveller = travellerGivenTo(state, p.id);
    return traveller ? [`${p.name} (the ${getCharacter(traveller).name})`] : [];
  });

  return (
    <>
      {stage === 'seats' ? (
        modern ? (
          <h2 className="setup-rule">Seating</h2>
        ) : (
          <p style={{ margin: 0 }}>
            {tor ? (
              <strong>Drag each name to its seat.</strong>
            ) : (
              <>
                <strong>First, seat everyone.</strong>{' '}
                <span className="muted">
                  Drag names to where people really sit, and {storytellerName || 'your name'} to
                  where you sit.
                </span>
              </>
            )}
          </p>
        )
      ) : fixed ? (
        <div className="row">
          <button className="chip" onClick={() => setStage('seats')}>
            {modern ? <Icon name="back" size={16} /> : '‹'} Back to seating
          </button>
          <strong>{tor ? 'Tor · Private' : 'Gardener'}</strong>
        </div>
      ) : (
        <>
          <button
            className="chip"
            style={modern ? undefined : { alignSelf: 'flex-start' }}
            onClick={() => setStage('seats')}
          >
            {modern ? <Icon name="back" size={16} /> : '‹'} Back to seating
          </button>
          <div className="segmented" role="group" aria-label="What dragging moves">
            <button aria-pressed={mode === 'people'} onClick={() => setMode('people')}>
              Move people
            </button>
            <button aria-pressed={mode === 'roles'} onClick={() => setMode('roles')}>
              Move roles
            </button>
          </div>
        </>
      )}
      <SeatCircle
        setupHost={modern ? { photo: host?.photo ?? null } : undefined}
        compactReminders={modern}
        seats={views}
        showRoles={fixed && stage === 'roles'}
        storytellerSlot={state.storytellerSlot}
        onSeatTap={setSheetFor}
        onSeatDrop={dropSeat}
        onStorytellerDrop={moveStoryteller}
        dragGhost={draggingPeople ? 'name' : 'token'}
        storytellerName={storytellerName}
      >
        {modern && <Icon name={draggingPeople ? 'people' : 'shuffle'} size={22} />}
        <strong style={{ color: 'var(--text)' }}>
          {draggingPeople ? 'Drag people' : 'Drag roles'}
        </strong>
        <span>
          {stage === 'seats'
            ? modern
              ? 'to their seats, including the Storyteller.'
              : 'to where they sit.'
            : mode === 'people'
              ? 'to where they sit. Tokens stay put.'
              : fixed
                ? 'to assign them.'
                : modern
                  ? 'to the right player. Seats stay put.'
                  : 'to who has them. People stay put.'}
        </span>
      </SeatCircle>
      <RevolutionaryPairing />
      {stage === 'seats' && revolutionaryPair(state) && <TravellersToCome from={0} />}

      {stage === 'seats' ? (
        readyToDeal &&
        (tor ? (
          <section className="card angel-stack">
            <strong>Tor · Keep the phone</strong>
            <div>
              Nobody draws a token. Keep each character and team secret until that player dies.
            </div>
            <button className="primary" onClick={() => setStage('roles')}>
              Check private assignments
            </button>
          </section>
        ) : gardener ? (
          <section className="card angel-stack">
            <strong>Gardener</strong>
            <div>
              Assign each character yourself, then pass the phone clockwise for private reveals.
            </div>
            <button className="primary" onClick={() => setStage('roles')}>
              Assign characters
            </button>
          </section>
        ) : (
          <>
            <div className="section-title" style={{ margin: 0 }}>
              {modern ? 'Deal characters' : 'Then the characters'}
            </div>
            <HandoutCard />
            <button className={modern ? 'setup-link' : undefined} onClick={() => setStage('roles')}>
              {modern ? 'Place the characters myself' : 'Place the characters myself (drag them)'}
            </button>
          </>
        ))
      ) : (
        <>
          {gardener ? (
            <>
              {keeping.length > 0 && (
                <small className="muted">
                  Reserved Travellers stay with their players. Tap their seat to change who gets
                  one.
                </small>
              )}
              <IssueList issues={issues.filter((i) => i.section === 'grimoire')} />
              <HandoutCard
                onTold={() => {
                  dispatch({ type: 'CharactersHandedOut' });
                  onNext();
                }}
              />
            </>
          ) : (
            <>
              <p className="muted" style={{ margin: 0, fontSize: '0.85rem' }}>
                Tap a seat to see the role, set a Traveller's alignment, or replace the person.
                {mode === 'people' &&
                  keeping.length > 0 &&
                  ` Wherever you move ${andList(keeping)}, their token goes too.`}
              </p>
              <IssueList issues={issues.filter((i) => i.section === 'grimoire')} />
              <button className="primary" onClick={onNext}>
                Next: Night 1
              </button>
            </>
          )}
        </>
      )}

      {sheetFor !== null && (
        <SeatSheet
          startIndex={sheetFor}
          placing={stage === 'roles'}
          onClose={() => setSheetFor(null)}
        />
      )}
    </>
  );
}

/**
 * Hand out characters on the phone: players come up (or pass it round) clockwise, so each
 * character lands at the right seat. Afterwards seats and characters are set.
 */
function HandoutCard({ onTold }: { onTold?: () => void }) {
  const { state, issues } = useSetup();
  const modern = useRedesign();
  const gardener = assignedByGardener(state);
  const { navigate, replace } = useNavigation();
  const progress = useHandout((s) => s.progress);
  const save = useHandout((s) => s.set);
  const problem = issues.find((i) => i.section === 'bag' && i.severity === 'error');
  const ready = readyForHandout(state, issues);
  const started = progress?.gameId === state.id;
  // Someone who's seen theirs has a different one now (who a Traveller's for was changed, say).
  const changed =
    started &&
    (gardener !== !!progress.assigned ||
      (!!progress.shown && !canCarryOn(state, progress.seat, progress.shown)));
  const inProgress = started && progress.stage !== 'done';
  const start = (fresh: boolean) => {
    if (gardener) {
      save({
        ...(fresh || !started ? newHandout(state.id) : progress),
        assigned: true,
        stage: 'pass',
        again: false,
      });
    } else if (fresh) save(newHandout(state.id));
    navigate({ name: 'handout', gameId: state.id });
  };

  return (
    <section
      className="card setup-deal"
      style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
    >
      {!gardener && !modern && <strong>Hand out characters on the phone</strong>}
      <span className="muted" style={{ fontSize: '0.9rem' }}>
        {gardener
          ? 'Pass the phone clockwise. Each player sees only the role you assigned.'
          : revolutionaryPair(state)
            ? 'The pair goes first. Draw the second character at random or choose a match yourself.'
            : modern
              ? 'Deal clockwise on this phone. Each player sees only their own character.'
              : 'Quickest: the phone shows each player their character, clockwise from you, so every character lands at the right seat. Or use the bag and place them yourself.'}
      </span>
      {!ready && (!gardener || problem) && (
        <span style={{ fontSize: '0.9rem', color: 'var(--warn)' }}>
          {problem?.message ?? 'Finish choosing the characters first.'}{' '}
          <button
            className="link-button"
            onClick={() => {
              replace({ name: 'setup', gameId: state.id, step: 'bag' });
              window.scrollTo(0, 0);
            }}
          >
            Go to Characters
          </button>
        </span>
      )}
      {ready && changed && (
        <span style={{ fontSize: '0.9rem', color: 'var(--warn)' }}>
          Something's changed since some people saw their character, so hand them all out again.
        </span>
      )}
      <div className="row">
        {inProgress && !changed ? (
          <>
            <button className="grow primary" disabled={!ready} onClick={() => start(false)}>
              Continue ({drawingPair(state) ? 'draw' : 'seat'} {progress.seat + 1})
            </button>
            <button className="grow" disabled={!ready} onClick={() => start(true)}>
              Start again
            </button>
          </>
        ) : (
          <button
            className="grow primary"
            disabled={!ready}
            style={{ opacity: ready ? 1 : 0.5 }}
            onClick={() => start(true)}
          >
            {modern && <Icon name="phone" size={18} />}
            {gardener
              ? changed
                ? 'Show everyone again'
                : 'Show assigned characters'
              : changed
                ? 'Hand them out again'
                : 'Hand out characters'}
          </button>
        )}
      </div>
      {onTold && ready && (
        <button
          className="link-button"
          onClick={() => {
            if (started) save(null);
            onTold();
          }}
        >
          I’ve told everyone in person
        </button>
      )}
    </section>
  );
}
