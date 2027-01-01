import { hiddenIdentities } from '../../../engine/selectors/storyteller';
import { usePlayerPhotos } from '../../../app/friends';
import { getCharacter } from '../../../data/characters';
import type { EvilInfoCard } from '../../../engine/night/brief';
import type { GameState, PlayerState, StartingInfo } from '../../../engine/model/state';
import { Avatar } from '../../components/Avatar';
import { CharacterToken } from '../../components/CharacterToken';
import { RichText } from '../../components/RichText';

/** Player-facing content. Big, simple, and only what that player is allowed to see. */

/** A player's name, big, with their photo (or initial) to the left: easy to spot at the table. */
export function PlayerName({ player, label }: { player: PlayerState | undefined; label?: string }) {
  const photos = usePlayerPhotos(player ? [player] : []);
  if (!player) return null;
  const photo = photos[player.id];
  return (
    <div className="player-name-big player-named">
      <Avatar name={player.name} {...(photo && { photo })} size={48} />
      <span>{label ?? player.name}</span>
    </div>
  );
}

export function StormCard({
  state,
  card,
}: {
  state: GameState;
  card: { characterId: string; holderIds: readonly string[] };
}) {
  const def = getCharacter(card.characterId);
  return (
    <>
      <CharacterToken character={def} size={94} />
      <div className="player-name-big">{def.name}</div>
      <div className="player-title">
        {card.holderIds.length === 0
          ? 'Not in play'
          : card.holderIds.length === 1
            ? 'This player is the ' + def.name
            : 'These players are all the ' + def.name}
      </div>
      {card.holderIds.length > 0 && (
        <div className="player-names">
          {card.holderIds.map((id) => (
            <PlayerName key={id} player={state.players[id]} />
          ))}
        </div>
      )}
    </>
  );
}

export function EvilInfoView({ card }: { card: EvilInfoCard }) {
  return (
    <>
      {card.demon && (
        <section>
          <div className="player-title">This is the Demon</div>
          <PlayerName player={card.demon} />
        </section>
      )}
      {card.lunatics && (
        <section>
          <div className="player-title">
            {card.lunatics.length === 1
              ? 'This player is the Lunatic'
              : 'These players are Lunatics'}
          </div>
          <div className="player-names">
            {card.lunatics.map((p) => (
              <PlayerName key={p.id} player={p} />
            ))}
          </div>
        </section>
      )}
      {card.minions.length > 0 && (
        <section>
          <div className="player-title">
            {card.demon
              ? 'The Minions'
              : card.minions.length === 1
                ? 'Your Minion'
                : 'Your Minions'}
          </div>
          {/* One under another, photos lined up. */}
          <div className="player-names">
            {card.minions.map((m) => (
              <PlayerName key={m.id} player={m} />
            ))}
          </div>
        </section>
      )}
      {card.bluffs.length > 0 && (
        <section>
          <div className="player-title">Your bluffs{!card.pope && ' · Out of play'}</div>
          <div className="row bluff-tokens">
            {card.bluffs.map((id) => {
              const def = getCharacter(id);
              return (
                <div key={id}>
                  <CharacterToken character={def} size="var(--bluff-size, 80px)" />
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
  meaning?: readonly [yes: string, no: string] | null;
}) {
  return (
    <>
      <div className="big-number" style={{ fontSize: '4.5rem' }}>
        {value ? 'Yes' : 'No'}
      </div>
      {meaning && (
        <div className="player-message" style={{ fontSize: '1.2rem' }}>
          {value ? meaning[0] : meaning[1]}
        </div>
      )}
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
        <PlayerName key={id} player={state.players[id]} />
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
          <div
            key={id}
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}
          >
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
        <div
          key={p.playerId}
          style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}
        >
          {p.characterId && <CharacterToken character={getCharacter(p.characterId)} size={96} />}
          <PlayerName player={state.players[p.playerId]} />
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
        {!hiddenIdentities(state) && (
          <div className="player-message">There are no Outsiders in play.</div>
        )}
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
          <PlayerName key={id} player={state.players[id]} />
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
      {caption && (
        <div className="player-title">
          <RichText text={caption} />
        </div>
      )}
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
