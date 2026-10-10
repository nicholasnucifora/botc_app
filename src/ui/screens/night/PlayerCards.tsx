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
      {card.lunatic && (
        <section>
          <div className="player-title">This player is the Lunatic</div>
          <div className="player-name-big">{card.lunatic.name}</div>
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

export function YesNoView({
  value,
  meaning = ['One of them is the Demon.', 'Neither is the Demon.'],
}: {
  value: boolean;
  /** What yes and no mean (default: the Fortune Teller's). */
  meaning?: readonly [yes: string, no: string];
}) {
  return (
    <>
      <div className="big-number" style={{ fontSize: '4.5rem' }}>
        {value ? 'Yes' : 'No'}
      </div>
      <div className="player-message" style={{ fontSize: '1.2rem' }}>
        {value ? meaning[0] : meaning[1]}
      </div>
    </>
  );
}

/** Players pointed out to them (the Sage: one is the Demon who killed them). */
export function PlayersView({
  state,
  playerIds,
}: {
  state: GameState;
  playerIds: readonly string[];
}) {
  return (
    <div className="row" style={{ gap: 24, justifyContent: 'center', flexWrap: 'wrap' }}>
      {playerIds.map((id) => (
        <div key={id} className="player-name-big">
          {state.players[id]?.name}
        </div>
      ))}
    </div>
  );
}

/** Tokens shown side by side (the Dreamer's good and evil token). */
export function TokensView({ characterIds }: { characterIds: readonly string[] }) {
  return (
    <div className="row" style={{ gap: 16, justifyContent: 'center', flexWrap: 'wrap' }}>
      {characterIds.map((id) => {
        const def = getCharacter(id);
        return (
          <div key={id} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <CharacterToken character={def} size={110} />
            <div className="player-message">{def.name}</div>
          </div>
        );
      })}
    </div>
  );
}

/** People with their character tokens (the Twins see each other). */
export function PeopleView({
  state,
  people,
}: {
  state: GameState;
  people: ReadonlyArray<{ playerId: string; characterId?: string }>;
}) {
  return (
    <div className="row" style={{ gap: 20, justifyContent: 'center', flexWrap: 'wrap' }}>
      {people.map((p) => (
        <div key={p.playerId} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {p.characterId && <CharacterToken character={getCharacter(p.characterId)} size={96} />}
          <div className="player-name-big">{state.players[p.playerId]?.name}</div>
          {p.characterId && (
            <div className="player-message">{getCharacter(p.characterId).name}</div>
          )}
        </div>
      ))}
    </div>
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
  alignment,
}: {
  characterId: string;
  caption?: string;
  /** "You are good / evil" under the token (a new character). */
  alignment?: 'good' | 'evil' | null;
}) {
  const def = getCharacter(characterId);
  return (
    <>
      {caption && <div className="player-title">{caption}</div>}
      <CharacterToken character={def} size={140} />
      <div className="player-name-big">{def.name}</div>
      {alignment && (
        <div className={`player-message ${alignment === 'good' ? 'good-text' : 'evil-text'}`}>
          You are {alignment} {alignment === 'good' ? '👍' : '👎'}
        </div>
      )}
    </>
  );
}
