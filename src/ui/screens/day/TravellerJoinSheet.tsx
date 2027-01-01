import { TravellerPosition, TravellerSide, TravellerSummary } from './TravellerSteps';
import { Sheet } from '../../components/Sheet';
import { Art } from '../../components/GuideControls';
import { GameCircle } from '../../components/GameCircle';
import { useRedesign } from '../../redesign';
import { hiddenIdentities } from '../../../engine/selectors/storyteller';
import { useEffect, useState } from 'react';
import { useFriends } from '../../../app/friends';
import { newId } from '../../../app/ids';
import { useNavigation } from '../../../app/navigation';
import { useGameStoryteller } from '../../../app/storyteller';
import { TRAVELLERS, getCharacter } from '../../../data/characters';
import type { Alignment, CharacterId } from '../../../engine/model/types';
import { evilTeam } from '../../../engine/night/plan';
import { seatedPlayers } from '../../../engine/selectors/players';
import { CharacterGrid } from '../../components/CharacterGrid';
import { GrimoireView } from '../../components/GrimoireView';
import { useGame } from '../../useGame';
import { CharacterReveal, EvilInfoView } from '../night/PlayerCards';
import { PlayerMode } from '../night/PlayerMode';

/** Travellers from the script's own set come first. */
const TB_TRAVELLERS = ['scapegoat', 'gunslinger', 'beggar', 'bureaucrat', 'thief'];

/**
 * A Traveller joins mid-game: who, which Traveller, which side (your choice), and where they
 * sit. Then they're shown who they are on the phone, and, if evil, who the Demon is.
 */
export function TravellerJoinSheet({
  onClose,
  onJoin,
}: {
  onClose: () => void;
  onJoin: (id: string) => void;
}) {
  const { state, dispatch } = useGame();
  const { friends, load } = useFriends();
  const storyteller = useGameStoryteller(state);
  const [name, setName] = useState('');
  const [rosterId, setRosterId] = useState<string | null>(null);
  const [characterId, setCharacterId] = useState<CharacterId | null>(null);
  const [alignment, setAlignment] = useState<Alignment | null>(null);
  /** Where they sit: just before seat `gap` (0 = first after the Storyteller; n = last). */
  const modern = useRedesign();
  const [named, setNamed] = useState(false);
  const [confirmed, confirmSeat] = useState(false);
  const [gap, setGap] = useState<number | null>(null);

  useEffect(() => {
    if (friends === null) void load();
  }, [friends, load]);

  const players = seatedPlayers(state);
  const seatedRoster = new Set(Object.values(state.players).map((p) => p.rosterId));
  const available = (friends ?? []).filter(
    (f) =>
      !seatedRoster.has(f.id) && f.id !== storyteller?.id && f.id !== state.knaves?.second.rosterId,
  );
  const inPlay = new Set(players.map((p) => p.characterId));
  const travellers = TRAVELLERS.filter((t) => !inPlay.has(t.id)).sort(
    (a, b) => rank(a.id) - rank(b.id) || a.name.localeCompare(b.name),
  );
  const ready = name.trim() && characterId && alignment && gap !== null;

  const between = (k: number) => {
    const st = storyteller?.name ?? 'the Storyteller';
    const before = k === 0 ? st : players[k - 1]?.name;
    const after = k === players.length ? st : players[k]?.name;
    return `${before} and ${after}`;
  };

  const join = () => {
    if (!name.trim() || !characterId || !alignment || gap === null) return;
    const next = players[gap];
    const playerId = newId();
    dispatch(
      {
        type: 'PlayerSeated',
        playerId,
        name: name.trim(),
        seatIndex: next ? state.seats.indexOf(next.id) : state.seats.length,
        rosterId,
      },
      { type: 'CharacterAssigned', playerId, characterId },
      { type: 'TravellerAlignmentSet', playerId, alignment },
    );
    if (hiddenIdentities(state)) onClose();
    else onJoin(playerId);
  };

  const who = (
    <>
      {' '}
      <div className="section-title">Who?</div>
      {available.length > 0 && (
        <div className="chip-row">
          {available.map((f) => (
            <button
              key={f.id}
              className={`chip${rosterId === f.id ? ' selected' : ''}`}
              aria-pressed={rosterId === f.id}
              onClick={() => {
                setRosterId(f.id);
                setName(f.name);
              }}
            >
              {f.name}
            </button>
          ))}
        </div>
      )}
      <input
        className="text-input"
        value={name}
        onChange={(e) => {
          setName(e.target.value);
          setRosterId(null);
        }}
        placeholder="Or type a name"
        autoCapitalize="words"
        autoComplete="off"
        aria-label="Traveller's name"
      />
    </>
  );
  if (modern) {
    const guest = name.trim();
    const hidden = hiddenIdentities(state);
    const step = !named
      ? 'who'
      : !characterId
        ? 'role'
        : !confirmed || gap === null
          ? 'seat'
          : !alignment
            ? 'side'
            : 'review';
    return (
      <Sheet key={step} title="Add Traveller" label="Traveller joins" onClose={onClose}>
        {!named ? (
          <>
            {who}
            <button className="primary" disabled={!guest} onClick={() => setNamed(true)}>
              Choose Traveller
            </button>
          </>
        ) : !characterId ? (
          <>
            <p>Choose {guest}’s Traveller</p>
            <div className="popup-tokens">
              {travellers.map((t) => (
                <button key={t.id} onClick={() => setCharacterId(t.id)}>
                  <Art id={t.id} />
                  {t.name}
                </button>
              ))}
            </div>
            <button className="secondary" onClick={() => setNamed(false)}>
              Change name
            </button>
          </>
        ) : gap === null || !confirmed ? (
          <>
            <TravellerPosition
              name={guest}
              between={gap === null ? null : between(gap)}
              confirm={() => confirmSeat(true)}
              reset={() => setGap(null)}
            >
              <GameCircle
                state={state}
                choose={() => setGap(null)}
                {...(gap === null
                  ? { gaps: setGap }
                  : {
                      guest: {
                        index: gap,
                        name: guest,
                        photo: available.find((f) => f.id === rosterId)?.photo ?? undefined,
                      },
                    })}
              >
                {gap !== null && <strong>{guest}</strong>}
              </GameCircle>
            </TravellerPosition>
            <button
              className="secondary"
              onClick={() => {
                setCharacterId(null);
                setGap(null);
                confirmSeat(false);
              }}
            >
              Change Traveller
            </button>
          </>
        ) : !alignment ? (
          <TravellerSide name={guest} choose={setAlignment} back={() => confirmSeat(false)} />
        ) : (
          <>
            <TravellerSummary
              name={guest}
              role={characterId}
              alignment={alignment}
              hidden={hidden}
            />
            <button className="primary" onClick={join}>
              {hidden ? 'Add Traveller' : 'Hand to ' + guest}
            </button>
            <button className="secondary" onClick={() => setAlignment(null)}>
              Change team
            </button>
          </>
        )}
      </Sheet>
    );
  }
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="Traveller joins">
      <div className="overlay-header">
        <div className="grow" style={{ fontWeight: 600 }}>
          Traveller joins
        </div>
        <button onClick={onClose}>Cancel</button>
      </div>
      <div className="overlay-body">
        {who}
        <div className="section-title">Which Traveller?</div>
        <CharacterGrid
          choices={travellers.map((t) => ({ character: t, selected: t.id === characterId }))}
          onPick={(c) => setCharacterId(c.id)}
        />

        <div className="section-title">Good or evil? (your choice)</div>
        <div className="segmented" role="group" aria-label="Traveller alignment">
          <button aria-pressed={alignment === 'good'} onClick={() => setAlignment('good')}>
            Good
          </button>
          <button aria-pressed={alignment === 'evil'} onClick={() => setAlignment('evil')}>
            Evil
          </button>
        </div>

        <div className="section-title">Where do they sit?</div>
        <p className="muted" style={{ margin: 0 }}>
          {gap === null ? 'Tap a dotted space on the circle.' : `Between ${between(gap)}.`}
        </p>
        <GrimoireView
          state={state}
          bluffs="none"
          gaps={{ selected: gap, onPick: setGap, label: name.trim() || 'New' }}
        />

        <button
          className="primary"
          disabled={!ready}
          style={{ opacity: ready ? 1 : 0.5 }}
          onClick={join}
        >
          {characterId && name.trim()
            ? `Add ${name.trim()} as the ${getCharacter(characterId).name}`
            : 'Add Traveller'}
        </button>
        <p className="muted" style={{ margin: 0, fontSize: '0.85rem' }}>
          {hiddenIdentities(state)
            ? 'Tor · Announce that a Traveller joined. Keep their character and team secret.'
            : 'Next, hand them the phone: it shows who they are, their side and, if evil, who the Demon is.'}
        </p>
      </div>
    </div>
  );
}

/** Render on its own, so even keyboard and screen reader users can't reach the day. */
export function TravellerArrival({ playerId, onClose }: { playerId: string; onClose: () => void }) {
  const { state } = useGame();
  const setLocked = useNavigation((s) => s.setLocked);
  useEffect(() => {
    setLocked(true);
    return () => setLocked(false);
  }, [setLocked]);
  const joined = state.players[playerId];
  if (hiddenIdentities(state) || !joined?.characterId || !joined.travellerAlignment)
    return <PlayerMode message="Hand back to the Storyteller" onStorytellerUnlock={onClose} />;
  const demon = evilTeam(state).demon;
  return (
    <PlayerMode onStorytellerUnlock={onClose}>
      <CharacterReveal characterId={joined.characterId} caption="You are" />
      <div className="player-message">You are {joined.travellerAlignment}.</div>
      {joined.travellerAlignment === 'evil' && demon && (
        <EvilInfoView card={{ demon, minions: [], bluffs: [] }} />
      )}
    </PlayerMode>
  );
}
function rank(id: CharacterId): number {
  const i = TB_TRAVELLERS.indexOf(id);
  return i === -1 ? TB_TRAVELLERS.length : i;
}
