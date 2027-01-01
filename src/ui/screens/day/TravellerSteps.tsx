import type { ReactNode } from 'react';
import type { Alignment } from '../../../engine/model/types';
import { getCharacter } from '../../../data/characters';

export function TravellerPosition({
  name,
  between,
  confirm,
  reset,
  children,
}: {
  name: string;
  between: string | null;
  confirm: () => void;
  reset: () => void;
  children: ReactNode;
}) {
  return (
    <>
      <p>{between ? name + ' sits between ' + between + '.' : 'Tap a + to seat ' + name + '.'}</p>
      {children}
      {between && (
        <>
          <button className="primary" onClick={confirm}>
            Confirm seat
          </button>
          <button className="secondary" onClick={reset}>
            Change seat
          </button>
        </>
      )}
    </>
  );
}
export function TravellerSide({
  name,
  choose,
  back,
}: {
  name: string;
  choose: (side: Alignment) => void;
  back: () => void;
}) {
  return (
    <>
      <p>Choose {name}’s team privately.</p>
      <div className="tool-grid">
        {(['good', 'evil'] as const).map((side) => (
          <button key={side} onClick={() => choose(side)}>
            {side === 'good' ? 'Good' : 'Evil'}
          </button>
        ))}
      </div>
      <button className="secondary" onClick={back}>
        Change seat
      </button>
    </>
  );
}
export function TravellerSummary({
  name,
  role,
  alignment,
  hidden,
}: {
  name: string;
  role: string;
  alignment: Alignment;
  hidden: boolean;
}) {
  const character = getCharacter(role);
  return (
    <>
      <strong>
        {name} · {character.name} · {alignment}
      </strong>
      <p>
        {hidden
          ? 'Announce a new Traveller without revealing their character or team.'
          : 'Announce ' + name + ' as the ' + character.name + '. ' + character.ability}
      </p>
    </>
  );
}
