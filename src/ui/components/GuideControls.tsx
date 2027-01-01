import { Icon } from './LineIcon';
import { getCharacter } from '../../data/characters';
import { CharacterToken } from './CharacterToken';
export function Art({ id }: { id: string }) {
  return (
    <span className="art" aria-hidden="true">
      <CharacterToken character={getCharacter(id)} tight size="100%" />
    </span>
  );
}

export function Abilities({
  show,
  change,
  scope = 'every team on this sheet',
}: {
  show: boolean;
  change: (value: boolean) => void;
  scope?: string;
}) {
  return (
    <button
      className="abilities"
      aria-description={'Applies to ' + scope}
      aria-pressed={show}
      onClick={() => change(!show)}
    >
      <Icon name="book" size={17} />
      <span>{show ? 'Hide' : 'Show'} abilities</span>
    </button>
  );
}
