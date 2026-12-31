import { BagOptionPanel } from '../../components/BagOptionPanel';
import { useRedesign } from '../../redesign';
import { Icon } from '../../components/LineIcon';
import { hiddenIdentities } from '../../../engine/selectors/storyteller';
import { useState } from 'react';
import { usePlayerPhotos } from '../../../app/friends';
import { getCharacter, TRAVELLERS } from '../../../data/characters';
import type { GameState, PlayerState } from '../../../engine/model/state';
import type { Alignment, CharacterId, PlayerId } from '../../../engine/model/types';
import { seatedPlayers } from '../../../engine/selectors/players';
import { MAX_PLAYERS, MIN_PLAYERS } from '../../../engine/setup/counts';
import {
  roomForTraveller,
  travellerEvents,
  travellerGivenTo,
  travellersInBag,
  withoutTravellerEvents,
} from '../../../engine/setup/travellers';
import { andList } from '../../andList';
import { Avatar } from '../../components/Avatar';
import { CharacterGrid } from '../../components/CharacterGrid';
import { CharacterToken } from '../../components/CharacterToken';
import { Sheet } from '../../components/Sheet';
import { useSetup } from './useSetup';

/** Trouble Brewing's own first, then the rest by name. */
const TRAVELLER_CHOICES = [...TRAVELLERS].sort(
  (a, b) => Number(b.edition === 'tb') - Number(a.edition === 'tb') || a.name.localeCompare(b.name),
);

/** What's being asked about a Traveller: who it's for, or which side they're on. */
interface Question {
  characterId: CharacterId;
  about: 'who' | 'side';
}

/**
 * The Travellers in this game and who each one's for, at the top of the Characters step: they
 * change how many characters everyone else needs. Just a question while there aren't any.
 */
export function TravellersCard({
  smallerBags = [],
  compact = false,
}: {
  compact?: boolean;
  smallerBags?: readonly number[];
}) {
  const { state } = useSetup();
  const [adding, setAdding] = useState(false);
  const [asking, setAsking] = useState<Question | null>(null);
  const travellers = travellersInBag(state);
  const others = state.seats.length - travellers.length;
  /** How many more people have to be Travellers: no more than 15 can play without being one. */
  const tooMany = Math.max(0, others - MAX_PLAYERS);

  return (
    <>
      {compact && travellers.length === 0 ? (
        adding ? null : (
          <button
            className="bag-option"
            aria-label="Add a Traveller"
            onClick={() => setAdding(true)}
          >
            <strong>Travellers</strong> + Add <Icon name="down" size={16} />
          </button>
        )
      ) : travellers.length === 0 ? (
        <div className="travellers-none">
          <div className="row">
            <span className="grow">
              {tooMany > 0
                ? `${others} people are playing, so at least ${tooMany} of them ${tooMany === 1 ? 'has to be a Traveller' : 'have to be Travellers'}.`
                : 'Is anyone leaving early, or playing a Traveller?'}
            </span>
            <button className="chip" onClick={() => setAdding(true)}>
              Add a Traveller
            </button>
          </div>
          {smallerBags.length > 0 && (
            <span className="muted" style={{ fontSize: '0.9rem' }}>
              There are bags ready for {andList(smallerBags)} players, not counting Travellers.
            </span>
          )}
        </div>
      ) : (
        <section className="card travellers-card">
          <div className="row">
            <strong className="grow">Travellers</strong>
            {roomForTraveller(state) && (
              <button className="chip" onClick={() => setAdding(true)}>
                Add another
              </button>
            )}
          </div>
          {travellers.map((traveller) => {
            const { said, whose, side } = soFar(state, traveller.id);
            const ask = (about: Question['about']) =>
              setAsking({ characterId: traveller.id, about });
            return (
              <div key={traveller.id} className="traveller-row">
                <CharacterToken character={traveller} size={44} />
                <div className="traveller-answers">
                  <strong>{traveller.name}</strong>
                  {said ? (
                    <>
                      <button className="who" onClick={() => ask('who')}>
                        <WhoFor player={whose} />
                      </button>
                      <button
                        className={`side${side ? ` ${side}-text` : ''}`}
                        onClick={() => ask('side')}
                      >
                        {side ? (side === 'good' ? 'Good' : 'Evil') : 'Good or evil?'}
                      </button>
                    </>
                  ) : (
                    <button className="who unanswered" onClick={() => ask('who')}>
                      Who's it for?
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          <span className="muted" style={{ fontSize: '0.9rem' }}>
            That leaves {others} other players
            {tooMany > 0 &&
              `, so at least ${tooMany} more ${tooMany === 1 ? 'has to be a Traveller' : 'have to be Travellers'}`}
            .
          </span>
        </section>
      )}
      {adding && <TravellerPicker onClose={() => setAdding(false)} />}
      {asking && (
        <TravellerSheet
          key={asking.characterId}
          {...asking}
          onClose={() => setAsking(null)}
          onDone={() => setAsking(null)}
        />
      )}
    </>
  );
}

/**
 * What's been said about a Traveller: whose it is (nobody's yet, if it's for someone at random) and
 * which side they're on. Once characters have been handed out, it's whoever has it.
 */
function soFar(state: GameState, characterId: CharacterId) {
  const plan = state.travellerPlans[characterId];
  const holder = seatedPlayers(state).find((p) => p.characterId === characterId);
  const has = state.handedOut ? holder : undefined;
  return {
    plan,
    said: plan !== undefined || has !== undefined,
    whose: plan?.playerId ? state.players[plan.playerId] : has,
    side: plan?.alignment ?? holder?.travellerAlignment ?? null,
  };
}

/** Who a Traveller's for: their photo and name, or dice for someone at random. */
export function WhoFor({ player }: { player: PlayerState | undefined }) {
  const photos = usePlayerPhotos(player ? [player] : []);
  return player ? (
    <>
      <Avatar
        name={player.name}
        {...(photos[player.id] && { photo: photos[player.id] })}
        size={24}
      />
      <span className="friend-name-text">{player.name}</span>
    </>
  ) : (
    <>
      <Dice size={24} />
      <span>At random</span>
    </>
  );
}

function Dice({ size }: { size: number }) {
  return (
    <span
      className="avatar avatar-initial"
      style={{ width: size, height: size, fontSize: size * 0.55 }}
      aria-hidden="true"
    >
      🎲
    </span>
  );
}

/**
 * Adding a Traveller: tap which one, then say who it's for. Or, for someone in particular
 * (`forPlayer`), just which one. It closes itself once that's been answered.
 */
export function TravellerPicker({
  forPlayer,
  onClose,
}: {
  forPlayer?: PlayerState;
  onClose: () => void;
}) {
  const { state, dispatch } = useSetup();
  const [asking, setAsking] = useState<Question | null>(null);
  const modern = useRedesign();
  const inBag = travellersInBag(state).map((t) => t.id);
  const people = state.seats.length;
  const room = roomForTraveller(state);
  const title = forPlayer ? `Which Traveller is ${forPlayer.name}?` : 'Add a Traveller';

  const pick = (characterId: CharacterId) => {
    if (!forPlayer) {
      setAsking({ characterId, about: 'who' });
      return;
    }
    const alignment = state.travellerPlans[characterId]?.alignment ?? null;
    dispatch(...travellerEvents(state, characterId, { playerId: forPlayer.id, alignment }));
    if (alignment) onClose();
    else setAsking({ characterId, about: 'side' });
  };

  const choices = TRAVELLER_CHOICES.map((character) => {
    const plan = state.travellerPlans[character.id];
    const chosen = inBag.includes(character.id);
    const whose = plan?.playerId ? state.players[plan.playerId] : undefined;
    return {
      character,
      selected: chosen,
      // Someone else's, when it's about one person.
      disabled: chosen ? !!forPlayer && !!whose && whose.id !== forPlayer.id : !room,
      ...(chosen && {
        note: whose?.name ?? (plan ? 'At random' : "Who's it for?"),
      }),
    };
  });
  const question = (
    <>
      {' '}
      {asking && (
        <TravellerSheet
          key={asking.characterId}
          {...asking}
          onClose={() => setAsking(null)}
          onDone={onClose}
        />
      )}
    </>
  );
  if (modern && !forPlayer)
    return (
      <>
        <BagOptionPanel title="Travellers" close={onClose} choices={choices} pick={pick}>
          {!room && (
            <p className="notice warning">
              At least {MIN_PLAYERS} people must play as non-Travellers.
            </p>
          )}
        </BagOptionPanel>
        {question}
      </>
    );
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label={title}>
      <div className="overlay-header">
        <div className="grow" style={{ fontWeight: 600 }}>
          {title}
        </div>
        <button onClick={onClose}>Close</button>
      </div>
      <div className="overlay-body">
        {room ? (
          <p className="muted" style={{ margin: 0, fontSize: '0.9rem' }}>
            {forPlayer
              ? 'Ask them which one they’d like.'
              : 'Tap one, then say who it’s for. If someone’s coming later, add them once they’re here instead: “Traveller joins” on the Day screen.'}
          </p>
        ) : (
          <p className="notice warning">
            There’s no room for {inBag.length > 0 ? 'another Traveller' : 'a Traveller'}: {people}{' '}
            people are playing, and at least {MIN_PLAYERS} of them can’t be Travellers.
          </p>
        )}
        <CharacterGrid choices={choices} onPick={(c) => pick(c.id)} />
      </div>
      {question}
    </div>
  );
}

/**
 * One Traveller: who it's for (someone in particular, or anyone at random), then which side
 * they're on. Nothing's chosen until it's tapped.
 */
export function TravellerSheet({
  characterId,
  about,
  onClose,
  onDone,
}: Question & {
  /** Closed without an answer. */
  onClose: () => void;
  onDone: () => void;
}) {
  const { state, dispatch } = useSetup();
  const [page, setPage] = useState(about);
  const traveller = getCharacter(characterId);
  const inBag = travellersInBag(state).some((t) => t.id === characterId);
  const { plan, whose, side } = soFar(state, characterId);
  const players = seatedPlayers(state);
  const photos = usePlayerPhotos(players);

  const giveTo = (playerId: PlayerId | null) => {
    if (plan?.playerId !== playerId) {
      dispatch(...travellerEvents(state, characterId, { playerId, alignment: side }));
    }
    if (side) onDone();
    else setPage('side');
  };
  const putOn = (alignment: Alignment) => {
    const playerId = plan ? plan.playerId : (whose?.id ?? null);
    dispatch(...travellerEvents(state, characterId, { playerId, alignment }));
    onDone();
  };

  if (page === 'side') {
    const title = `Is ${whose?.name ?? `the ${traveller.name}`} good or evil?`;
    return (
      <Sheet label={title} onClose={onDone}>
        <div className="row" style={{ gap: 12 }}>
          {whose ? (
            <Avatar
              name={whose.name}
              {...(photos[whose.id] && { photo: photos[whose.id] })}
              size={48}
            />
          ) : (
            <CharacterToken character={traveller} size={48} />
          )}
          <h2 className="grow">{title}</h2>
        </div>
        <p className="muted" style={{ margin: 0, fontSize: '0.9rem' }}>
          {hiddenIdentities(state) ? (
            'Tor · Choose privately. Keep their character and team secret.'
          ) : (
            <>
              Your choice. If you hand out characters on the phone, it tells{' '}
              {whose ? 'them' : 'whoever gets it'} in private.
            </>
          )}
        </p>
        <div className="traveller-sides">
          {(['good', 'evil'] as const).map((alignment) => (
            <button
              key={alignment}
              className={`${alignment}-text${side === alignment ? ' selected' : ''}`}
              aria-pressed={side === alignment}
              onClick={() => putOn(alignment)}
            >
              {alignment === 'good' ? 'Good' : 'Evil'}
            </button>
          ))}
        </div>
        {!side && (
          <button className="link-button" style={{ alignSelf: 'center' }} onClick={onDone}>
            Decide later (before night 1)
          </button>
        )}
      </Sheet>
    );
  }

  const title = `Who's the ${traveller.name}?`;
  return (
    <Sheet label={title} onClose={onClose}>
      <div className="row" style={{ gap: 12 }}>
        <CharacterToken character={traveller} size={48} />
        <h2 className="grow">{title}</h2>
      </div>
      <p className="muted" style={{ margin: 0, fontSize: '0.9rem' }}>
        {traveller.ability}
      </p>
      {state.handedOut && (
        <p className="notice warning">
          Everyone has their character already, so changing this means handing them out again.
        </p>
      )}
      <button
        className={`friend-name traveller-random${plan?.playerId === null ? ' selected' : ''}`}
        aria-pressed={plan?.playerId === null}
        onClick={() => giveTo(null)}
      >
        <Dice size={32} />
        <span className="grow">
          Someone at random
          <span className="action-hint">
            {hiddenIdentities(state)
              ? 'Assigned privately in the grimoire.'
              : 'It goes in the bag: whoever draws it plays it.'}
          </span>
        </span>
      </button>
      <p style={{ margin: '4px 0 0' }}>
        Or someone in particular, like whoever has to leave early:
      </p>
      <div className="storyteller-choices">
        {[...players]
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((p) => {
            const given = travellerGivenTo(state, p.id);
            const another = given !== null && given !== characterId;
            return (
              <button
                key={p.id}
                className={`friend-name${given === characterId ? ' selected' : ''}`}
                aria-pressed={given === characterId}
                disabled={another}
                onClick={() => giveTo(p.id)}
              >
                <Avatar name={p.name} {...(photos[p.id] && { photo: photos[p.id] })} size={28} />
                <span className="grow friend-name-text">
                  {p.name}
                  {another && <span className="action-hint">{getCharacter(given).name}</span>}
                </span>
              </button>
            );
          })}
      </div>
      {inBag && (
        <button
          className="danger-text"
          onClick={() => {
            dispatch(...withoutTravellerEvents(state, characterId));
            onClose();
          }}
        >
          Take the {traveller.name} out
        </button>
      )}
    </Sheet>
  );
}
