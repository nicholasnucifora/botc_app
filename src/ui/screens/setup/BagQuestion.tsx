import { useState } from 'react';
import type { Friend, PreparedBag } from '../../../app/persistence/db';
import type { CharacterDef } from '../../../data/schema';
import { MIN_PLAYERS } from '../../../engine/setup/counts';
import { andList } from '../../andList';
import { Avatar } from '../../components/Avatar';
import { BagExtras, BagTokens } from '../../components/BagTokens';
import { HoldButton } from '../../components/HoldButton';
import { StorytellerSheet } from '../../components/StorytellerChoices';

/**
 * There's a prepared bag for this many players: use it, or not? It's asked outright, and has to be
 * answered before choosing characters, since a bag that's only on show looks like it's already
 * chosen.
 *
 * The Storyteller's own only open once they've said who they are, every time: seeing inside
 * someone else's spoils a game. Anyone else's can be used without a look inside first.
 */
export function BagQuestion({
  playerCount,
  storyteller,
  own,
  others,
  using,
  friends,
  isPlaying,
  travellers,
  onUse,
  onKeep,
  onNone,
  onTravellers,
}: {
  /** Not counting Travellers. */
  playerCount: number;
  storyteller: Friend | null;
  own: readonly PreparedBag[];
  others: ReadonlyArray<{ preparedBy: string; bags: readonly PreparedBag[] }>;
  /** The one the game has already, if this is about changing it. */
  using: PreparedBag | undefined;
  friends: readonly Friend[];
  isPlaying: (friendId: string) => boolean;
  travellers: readonly CharacterDef[];
  onUse: (bag: PreparedBag) => void;
  /** Carry on as it is: with no bag, or the one it has. */
  onKeep: () => void;
  /** Take out the one it has, and choose the characters instead. */
  onNone: () => void;
  onTravellers: () => void;
}) {
  /** Who they've said they are, so that person's bags (and nobody else's) can show. */
  const [opened, setOpened] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  const nameOf = (id: string | null) => friends.find((f) => f.id === id)?.name ?? 'Someone';
  const ready = own.length + others.reduce((n, o) => n + o.bags.length, 0);

  return (
    <section className="card bag-question">
      <h2>
        {using && using.playerCount !== playerCount
          ? `${nameOf(using.preparedBy)}'s bag is for ${using.playerCount} players, and now there are ${playerCount}. Use a different one?`
          : using
            ? 'Use a different bag?'
            : ready === 1
              ? `There's a bag ready for ${playerCount} players. Use it?`
              : `There are bags ready for ${playerCount} players. Use one?`}
      </h2>

      {storyteller && own.length > 0 && (
        <div className="bag-choice">
          <BagOwner
            who={storyteller}
            name={storyteller.name}
            count={own.length}
            hint={
              opened === storyteller.id
                ? 'Tap the one to use.'
                : `Only hold this if you're ${storyteller.name}: you'll see what's in ${own.length === 1 ? 'it' : 'them'}.`
            }
            onNotYou={() => setChoosing(true)}
          />
          {opened === storyteller.id ? (
            own.map((b) => (
              <button
                key={b.id}
                className="list-button prepared-bag answer"
                onClick={() => onUse(b)}
              >
                <BagTokens characterIds={b.characterIds} />
                <BagExtras
                  storytellerCharacters={b.storytellerCharacters}
                  bluffs={b.bluffs}
                  redHerring={b.redHerring}
                />
                <span>
                  <strong>Use this one</strong>{' '}
                  <span className="muted">· made {new Date(b.createdAt).toLocaleDateString()}</span>
                </span>
              </button>
            ))
          ) : (
            <HoldButton
              className="go answer"
              label={
                own.length === 1
                  ? `Yes, I'm ${storyteller.name}: use my bag`
                  : `Yes, I'm ${storyteller.name}: choose one`
              }
              onComplete={() => (own.length === 1 ? onUse(own[0]!) : setOpened(storyteller.id))}
            />
          )}
        </div>
      )}

      {others.map(({ preparedBy, bags }) => {
        const who = friends.find((f) => f.id === preparedBy);
        const name = nameOf(preparedBy);
        // The oldest: they're all the same from the outside.
        const oldest = bags[0]!;
        const yes = bags.length === 1 ? `Yes, use ${name}'s bag` : `Yes, use one of ${name}'s`;
        return (
          <div key={preparedBy} className="bag-choice">
            <BagOwner
              who={who}
              name={name}
              count={bags.length}
              hint="You'll see what's in it once it's in this game."
            />
            {isPlaying(preparedBy) ? (
              <>
                <p className="notice warning">
                  {name} is playing, so they may recognise the characters. Hold if that's OK.
                </p>
                <HoldButton
                  className="go answer"
                  label={`${yes} anyway`}
                  onComplete={() => onUse(oldest)}
                />
              </>
            ) : (
              <button className="answer" onClick={() => onUse(oldest)}>
                {yes}
              </button>
            )}
          </div>
        );
      })}

      {using ? (
        <>
          <button className="answer" onClick={onKeep}>
            No, keep {nameOf(using.preparedBy)}'s bag
          </button>
          <button className="answer" onClick={onNone}>
            No bag: I'll choose the characters
          </button>
        </>
      ) : (
        <button className="answer" onClick={onKeep}>
          No, I'll choose the characters
        </button>
      )}

      {(travellers.length > 0 || playerCount > MIN_PLAYERS) && (
        <p className="muted bag-travellers">
          {travellers.length > 0 ? (
            <>
              Not counting the {andList(travellers.map((t) => t.name))}.{' '}
              <button className="link-button" onClick={onTravellers}>
                Change Travellers
              </button>
            </>
          ) : (
            <>
              Is anyone playing a Traveller?{' '}
              <button className="link-button" onClick={onTravellers}>
                Choose them first
              </button>
              : bags are for everyone else.
            </>
          )}
        </p>
      )}

      {choosing && (
        <StorytellerSheet onChosen={() => setChoosing(false)} onClose={() => setChoosing(false)} />
      )}
    </section>
  );
}

/** Whose bag it is. */
function BagOwner({
  who,
  name,
  count,
  hint,
  onNotYou,
}: {
  who: Friend | undefined;
  name: string;
  count: number;
  hint: string;
  /** For the Storyteller's own: someone else is storytelling. */
  onNotYou?: () => void;
}) {
  return (
    <div className="row" style={{ gap: 10 }}>
      <Avatar name={name} {...(who?.photo && { photo: who.photo })} size={36} />
      <span className="grow">
        <strong>
          {name}'s {count === 1 ? 'bag' : `${count} bags`}
        </strong>
        <span className="action-hint" style={{ display: 'block' }}>
          {hint}
        </span>
      </span>
      {onNotYou && (
        <button className="chip" onClick={onNotYou}>
          Not you?
        </button>
      )}
    </div>
  );
}
