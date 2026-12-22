import { hiddenIdentities } from '../../../engine/selectors/storyteller';
import type { ReactNode } from 'react';
import { useHandout } from '../../../app/handout';
import { getCharacter } from '../../../data/characters';
import type { PlayerState } from '../../../engine/model/state';
import type { Alignment, CharacterId } from '../../../engine/model/types';
import { isTraveller, seatedPlayers } from '../../../engine/selectors/players';
import { travellersLeft } from '../../../engine/setup/handout';
import { travellerEvents } from '../../../engine/setup/travellers';
import { CharacterToken } from '../../components/CharacterToken';
import { WhoFor } from './Travellers';
import { useSetup } from './useSetup';

/**
 * Once everyone has their character: who the Travellers are, to tell everyone, and good or evil for
 * each (the Storyteller's choice), without opening their seat. Says whether the phone told them.
 */
export function TravellerAlignments() {
  const { state, dispatch } = useSetup();
  const progress = useHandout((s) => s.progress);
  const travellers = seatedPlayers(state).filter(isTraveller);
  if (travellers.length === 0) return null;
  const shown = progress?.gameId === state.id ? progress.shown : undefined;
  return (
    <section className="card travellers-card">
      <div>
        <strong>Travellers</strong>
        <span className="action-hint">
          {travellers.some((p) => !p.travellerAlignment) && 'Good or evil? (Your choice.) '}
          {hiddenIdentities(state)
            ? 'Tor · Keep their characters and teams secret.'
            : "Tell everyone who they are and what they do, but not which side they're on."}
        </span>
      </div>
      {travellers.map((p) => {
        const told = shown?.[p.id]?.characterId === p.characterId ? shown?.[p.id] : undefined;
        const now = p.travellerAlignment;
        return (
          <SideRow
            key={p.id}
            characterId={p.characterId!}
            whose={p}
            side={now}
            onPick={(alignment) =>
              dispatch({ type: 'TravellerAlignmentSet', playerId: p.id, alignment })
            }
            note={
              hiddenIdentities(state) || !now ? null : told?.alignment === now ? (
                `The phone told them they're ${now}.`
              ) : told?.alignment ? (
                <span style={{ color: 'var(--warn)' }}>
                  The phone told them they're {told.alignment}: tell them that's changed.
                </span>
              ) : (
                `Tell them in private that they're ${now}.`
              )
            }
          />
        );
      })}
    </section>
  );
}

/**
 * Before handing out characters on the phone: the Travellers still to come, who each one's for, and
 * which side they're on. Choosing that now means the phone can tell them.
 */
export function TravellersToCome({ from }: { from: number }) {
  const { state, dispatch } = useSetup();
  const toCome = travellersLeft(state, from);
  if (toCome.length === 0) return null;
  const undecided = toCome.some((id) => !state.travellerPlans[id]?.alignment);
  return (
    <section className="card travellers-card">
      <div>
        <strong>Travellers</strong>
        <span className="action-hint">
          {hiddenIdentities(state)
            ? 'Tor · Choose teams privately.'
            : undecided
              ? 'Good or evil? (Your choice.) Choose now and the phone tells them.'
              : 'The phone tells them which side they’re on.'}
        </span>
      </div>
      {toCome.map((id) => {
        const { playerId = null, alignment = null } = state.travellerPlans[id] ?? {};
        return (
          <SideRow
            key={id}
            characterId={id}
            whose={playerId ? state.players[playerId] : undefined}
            side={alignment}
            onPick={(side) =>
              dispatch(...travellerEvents(state, id, { playerId, alignment: side }))
            }
          />
        );
      })}
    </section>
  );
}

/** A Traveller, who has it (or will), and a good or evil switch. */
function SideRow({
  characterId,
  whose,
  side,
  onPick,
  note,
}: {
  characterId: CharacterId;
  /** Nobody yet, if it's for someone at random. */
  whose: PlayerState | undefined;
  side: Alignment | null;
  onPick: (alignment: Alignment) => void;
  note?: ReactNode;
}) {
  const { name } = getCharacter(characterId);
  return (
    <div>
      <div className="row" style={{ gap: 10 }}>
        <CharacterToken character={getCharacter(characterId)} size={40} />
        <span className="grow traveller-who">
          <strong>{name}</strong>
          <span>
            <WhoFor player={whose} />
          </span>
        </span>
        <div className="segmented compact" role="group" aria-label={`Is the ${name} good or evil?`}>
          {(['good', 'evil'] as const).map((alignment) => (
            <button
              key={alignment}
              aria-pressed={side === alignment}
              onClick={() => onPick(alignment)}
            >
              {alignment === 'good' ? 'Good' : 'Evil'}
            </button>
          ))}
        </div>
      </div>
      {note && <span className="action-hint">{note}</span>}
    </div>
  );
}
