import { useState } from 'react';
import { getCharacter } from '../../../data/characters';
import { listOf, note } from '../../../engine/day/note';
import { ferrymanOffer } from '../../../engine/day/nominations';
import { CharacterToken } from '../../components/CharacterToken';
import { NoteParts } from '../../components/NoteParts';
import { useGame } from '../../useGame';

/** Only at dawn and in the private day view. The Storyteller declares the final day. */
export function Ferryman() {
  const { state, dispatch } = useGame();
  const [expanded, setExpanded] = useState(false);
  const offer = ferrymanOffer(state);
  if (!offer) return null;
  const { ids, returned, day, prompt } = offer;
  const names = listOf(ids);
  const count = ids.length;
  const tokens = count === 1 ? '1 vote' : `${count} votes`;
  const duringDay = state.phase.kind === 'day';
  if (returned && duringDay && !expanded)
    return (
      <button className="link-button" onClick={() => setExpanded(true)}>
        Ferryman · {count ? `${tokens} returned` : 'No votes to return'}
      </button>
    );
  if (!returned && !prompt && !expanded)
    return (
      <button className="link-button" onClick={() => setExpanded(true)}>
        Ferryman · Is this the final day?
      </button>
    );
  const decide = (finalDay: boolean) => {
    setExpanded(finalDay);
    dispatch({ type: 'FerrymanDecided', finalDay });
  };
  const message = returned
    ? count
      ? note`${names}, take back ${count === 1 ? 'your dead vote' : 'one dead vote each'}.`
      : note`Nobody needs a vote back. Votes spent today stay spent.`
    : count
      ? note`${names} ${count === 1 ? 'gets a dead vote back' : 'get one dead vote back each'}.`
      : note`No votes to return. Everyone who saved a token keeps it.`;
  return (
    <section className="card ferryman" aria-label="Ferryman" aria-live="polite">
      <div className="row">
        <CharacterToken character={getCharacter('ferryman')} size={46} tight />
        <div>
          <div className="section-title">Ferryman · Day {day}</div>
          <h2>{returned ? 'Announce to everyone' : 'Is this the final day?'}</h2>
        </div>
      </div>
      <div className="ferryman-message">
        {returned && '“The Ferryman is in play. '}
        <NoteParts parts={message} state={state} roleIcons={false} />
        {returned && '”'}
      </div>
      {returned ? (
        <>
          {count > 0 && (
            <span className="muted">{tokens} returned. Votes spent today stay spent.</span>
          )}
          {duringDay && <button onClick={() => setExpanded(false)}>Announced</button>}
        </>
      ) : (
        <>
          <span className="muted">
            Decide before voting. Usually this is the day with three alive. Only votes spent before
            today come back.
          </span>
          <div className="row">
            <button className="grow" onClick={() => decide(false)}>
              Not today
            </button>
            <button className="grow" onClick={() => decide(true)}>
              {count ? `Yes, return ${tokens}` : 'Yes, final day'}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
