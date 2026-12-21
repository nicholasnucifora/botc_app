import type { JINXES } from '../../engine/setup/jinxes';
import { CharacterToken } from './CharacterToken';
export function JinxList({ pairs }: { pairs: typeof JINXES }) {
  return (
    <ul className="jinx-list">
      {pairs.map(({ first, second, reason }) => (
        <li key={first.id + '-' + second.id}>
          <div className="jinx-pair">
            {[first, second].map((c) => (
              <span key={c.id}>
                <CharacterToken character={c} size={24} tight />
                {c.name}
              </span>
            ))}
          </div>
          {reason}
        </li>
      ))}
    </ul>
  );
}
