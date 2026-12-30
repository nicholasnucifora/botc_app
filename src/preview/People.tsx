import { guests } from './sample';
import { getCharacter } from '../data/characters';
import { CharacterToken } from '../ui/components/CharacterToken';
import { Icon } from './Art';

export function Art({ id }: { id: string }) {
  return (
    <span className="art" aria-hidden="true">
      <CharacterToken character={getCharacter(id)} tight size="100%" />
    </span>
  );
}

export function GameHeader({
  title,
  script = 'Trouble Brewing',
  back,
  info,
  undo,
}: {
  title: string;
  script?: string;
  back: () => void;
  info: () => void;
  undo: (() => void) | undefined;
}) {
  return (
    <div className="row game-header">
      <Heading title={title} sub={script} back={back} />
      <div>
        <button aria-label="Info · Storyteller’s guide" onClick={info}>
          <Icon name="info" size={21} />
        </button>
        <button disabled={!undo} onClick={undo}>
          <Icon name="undo" size={17} />
          Undo
        </button>
      </div>
    </div>
  );
}

export function Heading({ title, sub, back }: { title: string; sub: string; back: () => void }) {
  return (
    <div className="heading">
      <button className="back" aria-label="Back to Home" onClick={back}>
        <Icon name="home" size={21} />
      </button>
      <div>
        <h1>{title}</h1>
        <p>{sub}</p>
      </div>
    </div>
  );
}

// Draw the same invented portrait everywhere a guest appears. No host photos or external URLs.
const portraits = [
  ['#a97477', '#e7a876', '#38222a', '#5b303b'],
  ['#82a4a4', '#ac6746', '#251b24', '#26465b'],
  ['#bb9664', '#ffd1ae', '#af502b', '#523753'],
  ['#7892b3', '#edb084', '#423034', '#35465d'],
  ['#849887', '#96563e', '#34202c', '#884033'],
  ['#c38760', '#efbc89', '#9a5137', '#47313b'],
  ['#ad8cab', '#f0b891', '#211b2b', '#3c4454'],
  ['#799895', '#87533a', '#291f25', '#624136'],
  ['#bb7e75', '#ffcfaa', '#70412d', '#67283d'],
  ['#8998b6', '#d49566', '#352834', '#33455b'],
  ['#b37d64', '#c2865d', '#482f2c', '#663a2e'],
  ['#ad8cab', '#96563e', '#251822', '#452439'],
  ['#af935a', '#ebaf7f', '#9a6848', '#5b4156'],
  ['#729899', '#ebbf9f', '#241b2c', '#474562'],
  ['#938097', '#e3a16b', '#37252b', '#51304a'],
];
export function Face({ name }: { name: string }) {
  const i = name === 'Iris' ? 12 : guests.indexOf(name);
  const [bg, skin, hair, shirt] = portraits[i] ?? portraits[14]!;
  const long = i % 2 === 0;
  const curly = [1, 4, 7, 10, 12].includes(i);
  const glasses = [1, 5, 8, 13, -1].includes(i);
  return (
    <svg className="face" aria-hidden="true" viewBox="0 0 64 64" width="40" height="40">
      <rect width="64" height="64" fill={bg} />
      <path
        fill={hair}
        d={long ? 'M9 57Q15 43 13 28C12-1 51-3 51 28Q50 45 57 57Z' : 'M16 30C7 1 54-3 48 31Z'}
      />
      {curly && (
        <g fill={hair}>
          {[13, 21, 30, 39, 47].map((x, j) => (
            <circle key={x} cx={x} cy={[21, 15, 13, 14, 20][j]} r="8" />
          ))}
        </g>
      )}
      <path d="M6 67Q7 49 32 48T58 67" fill={shirt} />
      <path fill={skin} d="M26 40v10l6 7 6-7V40M17 28q-6-2-3 5l4 3m29-8q6-2 3 5l-4 3" />
      <path fill={skin} d="M17 28Q17 12 32 12T47 28Q48 44 32 47Q16 44 17 28" />
      <path
        fill={hair}
        d={
          curly
            ? 'M15 26Q12 6 31 8T49 25L42 19 38 22 34 19 27 22 23 19Z'
            : long
              ? 'M15 31Q9 4 34 6T48 30L39 15Q33 23 15 26Z'
              : 'M14 24Q10 8 25 7L43 5L40 9Q52 9 48 27L42 17Q34 22 19 20L16 30Z'
        }
      />
      <g fill="none" stroke="#301e26" strokeLinecap="round">
        <path d="M21 27l6-1m10 0 6 1" strokeWidth="1.7" />
        <path d="M24 31v1m16-1v1" strokeWidth="2.7" />
        <path d="M32 32l-1 4h2m-5 3q4 4 8 0" strokeWidth="1.25" />
        {glasses && (
          <g strokeWidth="1.65">
            <circle cx="24" cy="32" r="5.5" />
            <circle cx="40" cy="32" r="5.5" />
            <path d="M30 31h4" />
          </g>
        )}
      </g>
      {i % 4 === 3 && (
        <path fill={hair} d="M17 33Q21 41 32 42Q44 41 47 33Q45 47 32 48Q18 46 17 33" />
      )}
      <path fill="#fff0ca" d="M22 49l4-2 6 9-7-1zm20 0-4-2-6 9 7-1z" />
    </svg>
  );
}
