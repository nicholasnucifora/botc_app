import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
} from 'react';
import type { Move } from '../../../app/moveGame';
import { sameName, type Friend } from '../../../app/persistence/db';
import { BAG_MAKER, placesIn, STORYTELLER, type Place } from '../../../engine/history/people';
import type { GameState, PersonRef } from '../../../engine/model/state';
import { Avatar } from '../../components/Avatar';
import { grimoireSeat } from '../../components/grimoireSeat';
import { storytellerSlotFor, tableCells } from '../../components/seatLayout';
import { Sheet } from '../../components/Sheet';
import { andList } from '../../andList';
import { useDragAndDrop } from '../../hooks/useDragAndDrop';
import {
  likeliestFirst,
  newcomer,
  newcomers,
  nextEmpty,
  put,
  takeOff,
  type Matches,
} from './matches';

/** Where people wait to be put in their places (and can be dropped to take them off again). */
const TRAY = 'the-tray';
/** Tapping through everyone, one tap too many comes this soon after the last, in milliseconds. */
const EXTRA_TAP = 600;

/**
 * Who was who: the table as it was in the game, and the other host's players to put next to who
 * they were. Each stays beside the person they were, so anyone who isn't right stands out. Drag
 * them there, or tap them when asked who someone is. Nobody's filled in for you.
 */
export function Matching({
  start,
  end,
  ours,
  theirs,
  to,
  moving,
  problem,
  onMove,
}: {
  /** The game as it began, when everyone had the character they'd remember. */
  start: GameState;
  end: GameState;
  /** This host's players list. */
  ours: readonly Friend[];
  /** The other host's. */
  theirs: readonly Friend[];
  /** The other host's name. */
  to: string;
  moving: boolean;
  /** Why it couldn't be moved. */
  problem: string | null;
  onMove: (who: Omit<Move, 'game'>) => void;
}) {
  const photoOf = ({ rosterId, name }: PersonRef) =>
    ours.find((f) => (rosterId ? f.id === rosterId : sameName(f.name, name)))?.photo;

  // Everyone where they sat, the Storyteller too.
  const seats = end.seating;
  const st = storytellerSlotFor(seats.length, end.storytellerSlot);
  const cells = tableCells(seats.length + 1);
  const slotOf = (key: string) =>
    key === STORYTELLER ? st : (st + 1 + seats.indexOf(key)) % cells.length;
  const [places] = useState(() => {
    const all = placesIn(end);
    // Asked about in reading order: round the table from its top left corner.
    const order = ({ key }: Place) =>
      key === BAG_MAKER ? cells.length : slotOf(key) === cells.length - 1 ? -1 : slotOf(key);
    return all.sort((a, b) => order(a) - order(b));
  });

  /** People from the game who aren't on the other list yet: they'd be added to it. */
  const [added, setAdded] = useState(() => newcomers(places, theirs, photoOf));
  const [matches, setMatches] = useState<Matches>(() => new Map());
  const [current, setCurrent] = useState<string | null>(places[0]?.key ?? null);
  const [adding, setAdding] = useState(false);
  const tray = useRef<HTMLElement>(null);
  const people = useRef<HTMLDivElement>(null);

  const putIn = (key: string, person: Friend) => {
    const next = put(matches, key, person);
    setMatches(next);
    setCurrent(nextEmpty(places, next, key));
  };
  const free = (key: string) => {
    setMatches(takeOff(matches, key));
    setCurrent(key);
  };
  const { drag, handlers } = useDragAndDrop<Friend, string>({
    targetAt: (x, y) =>
      document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-place]')?.dataset.place ?? null,
    onDrop: (person, place) => {
      if (place !== TRAY) {
        putIn(place, person);
        return;
      }
      const from = places.find((p) => matches.get(p.key)?.id === person.id);
      if (from) free(from.key);
    },
    scrollWithin: () => ({
      top: 0,
      bottom: tray.current?.getBoundingClientRect().top ?? window.innerHeight,
    }),
  });

  // Whoever's being asked about comes into view, and so do the likeliest people for them.
  const asked = useRef(current);
  useEffect(() => {
    if (asked.current === current) return;
    asked.current = current;
    people.current?.scrollTo({ left: 0 });
    document
      .querySelector(`[data-place="${current}"]`)
      ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [current]);

  const isNew = (person: Friend) => added.some((f) => f.id === person.id);
  const placed = new Set([...matches.values()].map((f) => f.id));
  const waiting = [...theirs, ...added].filter((f) => !placed.has(f.id));
  const joining = added.filter((f) => placed.has(f.id));
  const asking = places.find((p) => p.key === current);
  const maker = places.find((p) => p.key === BAG_MAKER);

  const placeFor = ({ key, person }: Place, label?: ReactNode) => {
    const match = matches.get(key);
    const player = start.players[key] ?? end.players[key];
    const seat = player && grimoireSeat(player, 0);
    const photo = photoOf(person);
    const tap = () => (match ? free(key) : setCurrent(key));
    const was = `${person.name}${seat?.description ? `, ${seat.description}` : ''}`;
    return (
      <button
        type="button"
        data-place={key}
        className={`match-place${key === current ? ' current' : ''}${drag?.over === key ? ' over' : ''}`}
        aria-label={match ? `${was}: ${match.name} (tap to change)` : `${was}: who is this?`}
        aria-pressed={key === current}
        disabled={moving}
        {...(match && !moving ? handlers(match, tap) : { onClick: tap })}
      >
        <span className="match-person was">
          <span className="match-face">
            {seat?.token ?? <Avatar name={person.name} {...(photo && { photo })} size={44} />}
            {seat?.badge}
            {photo && seat?.token && (
              <img className="match-photo" src={photo} alt="" draggable={false} />
            )}
          </span>
          <Name name={person.name} />
          {label}
        </span>
        <span className={`match-person${match && drag?.source.id === match.id ? ' dragging' : ''}`}>
          <span className="match-face">
            {match ? (
              <Face person={match} isNew={isNew(match)} />
            ) : (
              <span className="match-gap">?</span>
            )}
          </span>
          {match && <Name name={match.name} />}
        </span>
      </button>
    );
  };

  return (
    <>
      <p className="match-how">
        Drag each player from {to} next to who they were in this game. Or just tap them as it asks.
      </p>
      <div className="match-table">
        {places
          .filter((p) => p !== maker)
          .map((p) => {
            const { row, column } = cells[slotOf(p.key)]!;
            return (
              <div key={p.key} style={{ gridRow: row, gridColumn: `${column} / span 2` }}>
                {placeFor(
                  p,
                  p.key === STORYTELLER && <span className="match-role">Storyteller</span>,
                )}
              </div>
            );
          })}
        {!places.some((p) => p.key === STORYTELLER) && (
          // An older game, that didn't note who ran it.
          <span
            className="match-role"
            style={{
              gridRow: cells[st]!.row,
              gridColumn: `${cells[st]!.column} / span 2`,
              placeSelf: 'center',
            }}
          >
            Storyteller
          </span>
        )}
      </div>
      {maker && (
        <div className="match-maker">
          {placeFor(maker, <span className="match-role">Made the bag</span>)}
        </div>
      )}

      <section
        className={`match-tray${cells.length > 10 ? ' low' : ''}`}
        ref={tray}
        data-place={TRAY}
      >
        {asking ? (
          <>
            <div className="row">
              <Avatar
                name={asking.person.name}
                {...(photoOf(asking.person) && { photo: photoOf(asking.person)! })}
                size={32}
              />
              <strong className="grow">
                Who's {asking.person.name}
                {asking.key === STORYTELLER && ', the Storyteller'}
                {asking.key === BAG_MAKER && ', who made the bag'}?
              </strong>
              <span className="muted">
                {matches.size} of {places.length}
              </span>
            </div>
            <div className="match-people" ref={people}>
              {likeliestFirst(
                waiting,
                asking.person.name,
                places.flatMap((p) => (matches.has(p.key) ? [] : [p.person.name])),
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`match-person${drag?.source.id === f.id ? ' dragging' : ''}`}
                  aria-label={`${f.name}${isNew(f) ? ' (new there)' : ''}`}
                  {...handlers(f, () => putIn(asking.key, f))}
                >
                  <span className="match-face">
                    <Face person={f} isNew={isNew(f)} />
                  </span>
                  <Name name={f.name} />
                </button>
              ))}
              <button type="button" className="match-person" onClick={() => setAdding(true)}>
                <span className="match-face">
                  <span className="match-gap">+</span>
                </span>
                <span className="match-name">Someone new</span>
              </button>
            </div>
            {added.length > 0 && (
              // Always there, if anyone's new: the people above stay put while tapping through.
              <span className="match-note">
                {waiting.some((f) => isNew(f) && sameName(f.name, asking.person.name))
                  ? `No ${asking.person.name} there yet, so they'd be added.`
                  : '\u00a0'}
              </span>
            )}
          </>
        ) : (
          <>
            <span>
              <strong>Is everyone right?</strong> Tap anyone who isn't.
            </span>
            {joining.length > 0 && (
              <span className="match-note">
                {andList(joining.map((f) => f.name))} will be added to the players at {to}.
              </span>
            )}
            {problem && <p className="notice warning">{problem}</p>}
            <MoveButton
              label={moving ? 'Moving…' : `Move to ${to}`}
              disabled={moving}
              onMove={() =>
                onMove({
                  found: new Map(
                    [...matches].map(([key, f]) => [key, { rosterId: f.id, name: f.name }]),
                  ),
                  joining,
                })
              }
            />
          </>
        )}
      </section>

      {drag && (
        <div className="match-ghost" style={{ left: drag.x, top: drag.y }} aria-hidden="true">
          <Avatar
            name={drag.source.name}
            {...(drag.source.photo && { photo: drag.source.photo })}
            size={60}
          />
          <span className="match-name">{drag.source.name}</span>
        </div>
      )}
      {adding && asking && (
        <AddSomeone
          to={to}
          taken={[...theirs, ...added]}
          onAdd={(name) => {
            const person = newcomer(name);
            setAdded([...added, person]);
            putIn(asking.key, person);
            setAdding(false);
          }}
          onClose={() => setAdding(false)}
        />
      )}
    </>
  );
}

/** It comes up where the people to tap were, so a tap that was meant for them doesn't count. */
function MoveButton({
  label,
  disabled,
  onMove,
}: {
  label: string;
  disabled: boolean;
  onMove: () => void;
}) {
  const shown = useRef(0);
  useEffect(() => {
    shown.current = performance.now();
  }, []);
  return (
    <button
      className="primary"
      disabled={disabled}
      onClick={() => {
        if (performance.now() - shown.current > EXTRA_TAP) onMove();
      }}
    >
      {label}
    </button>
  );
}

/** A name under a face. A long one gets smaller, so it isn't split or cut short. */
function Name({ name }: { name: string }) {
  const letters = Math.max(...name.split(/\s+/).map((word) => word.length));
  return (
    <span className="match-name" style={{ '--letters': letters } as CSSProperties}>
      {name}
    </span>
  );
}

function Face({ person: { name, photo }, isNew }: { person: Friend; isNew: boolean }) {
  return (
    <>
      <Avatar name={name} {...(photo && { photo })} size={44} />
      {isNew && <span className="match-new">NEW</span>}
    </>
  );
}

/**
 * Someone who isn't on the other host's list, for when their name is (there's a Michael there, but
 * it isn't this one). Anyone whose name isn't there is offered already.
 */
function AddSomeone({
  to,
  taken,
  onAdd,
  onClose,
}: {
  to: string;
  taken: readonly Friend[];
  onAdd: (name: string) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState('');
  const same = taken.find((f) => sameName(f.name, name));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim() && !same) onAdd(name);
  };
  return (
    <Sheet label="Someone new" onClose={onClose}>
      <h2>Someone new</h2>
      <p className="muted" style={{ margin: 0 }}>
        They'll be added to the players at {to}.
      </p>
      <form className="row" onSubmit={submit}>
        <input
          className="text-input grow"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Their name"
          autoFocus
          autoCapitalize="words"
          autoComplete="off"
          enterKeyHint="done"
          aria-label="Their name"
        />
        <button type="submit" disabled={!name.trim() || same !== undefined}>
          Add
        </button>
      </form>
      {same && (
        <p className="notice warning">
          There's already a {same.name} there. If this is someone else, give them a name that tells
          them apart.
        </p>
      )}
    </Sheet>
  );
}
