import { getCharacter } from '../../../data/characters';
import type { EvilInfoCard } from '../../../engine/night/brief';
import type { GameState, StartingInfo } from '../../../engine/model/state';
import { CharacterToken } from '../../components/CharacterToken';

/** Player-facing content. Big, simple, and only what that player is allowed to see. */

export function EvilInfoView({ card }: { card: EvilInfoCard }) {
  return (
    <>
      {card.demon && (
        <section>
          <div className="player-title">This is the Demon</div>
          <div className="player-name-big">{card.demon.name}</div>
        </section>
      )}
      {card.minions.length > 0 && (
        <section>
          <div className="player-title">
            {card.demon ? 'The Minions' : 'These are your Minions'}
          </div>
          {card.minions.map((m) => (
            <div key={m.id} className="player-name-big">
              {m.name}
            </div>
          ))}
        </section>
      )}
      {card.bluffs.length > 0 && (
        <section>
          <div className="player-title">These characters are not in play</div>
          <div className="row" style={{ justifyContent: 'center', flexWrap: 'wrap', gap: 16 }}>
            {card.bluffs.map((id) => {
              const def = getCharacter(id);
              return (
                <div key={id} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <CharacterToken character={def} size={80} />
                  {def.name}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </>
  );
}

export function NumberView({ value }: { value: number }) {
  return <div className="big-number">{value}</div>;
}

export function YesNoView({ value }: { value: boolean }) {
  return (
    <>
      <div className="big-number" style={{ fontSize: '4.5rem' }}>
        {value ? 'Yes' : 'No'}
      </div>
      <div className="player-message" style={{ fontSize: '1.2rem' }}>
        {value ? 'One of them is the Demon.' : 'Neither is the Demon.'}
      </div>
    </>
  );
}

/** "One of these players is the Chef" (or "0": no Outsiders). */
export function OneOfTwoView({ state, info }: { state: GameState; info: StartingInfo }) {
  if (info.shownCharacterId === null) {
    return (
      <>
        <div className="big-number">0</div>
        <div className="player-message">There are no Outsiders in play.</div>
      </>
    );
  }
  const def = getCharacter(info.shownCharacterId);
  return (
    <>
      <div className="player-title">One of these players is the</div>
      <CharacterToken character={def} size={110} />
      <div className="player-message">{def.name}</div>
      <div className="row" style={{ gap: 24 }}>
        {info.playerIds.map((id) => (
          <div key={id} className="player-name-big">
            {state.players[id]?.name}
          </div>
        ))}
      </div>
    </>
  );
}

/** A character token shown to a player: "You are" the Imp, or what the Ravenkeeper learns. */
export function CharacterReveal({
  characterId,
  caption,
}: {
  characterId: string;
  caption?: string;
}) {
  const def = getCharacter(characterId);
  return (
    <>
      {caption && <div className="player-title">{caption}</div>}
      <CharacterToken character={def} size={140} />
      <div className="player-name-big">{def.name}</div>
    </>
  );
}
