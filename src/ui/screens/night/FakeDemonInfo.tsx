import { getCharacter } from '../../../data/characters';
import { useGame } from '../../useGame';
import { CharacterGrid } from '../../components/CharacterGrid';

/**
 * The Lunatic's first night: make up their Demon info. "These are your Minions" is any players
 * (tap them on the grimoire above), and 3 good characters as bluffs (tap them below).
 */
export function FakeDemonInfo({
  count,
  minions,
  bluffs,
  onBluffs,
}: {
  count: number;
  minions: readonly string[];
  bluffs: readonly string[];
  onBluffs: (bluffs: string[]) => void;
}) {
  const { state, script } = useGame();
  const toggle = (id: string) =>
    onBluffs(bluffs.includes(id) ? bluffs.filter((b) => b !== id) : [...bluffs, id].slice(-3));
  const names = minions.map((id) => state.players[id]?.name).join(', ');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <p className="notice info">
        "These are your Minions": tap {count} player{count === 1 ? '' : 's'} on the grimoire (any
        players).{names && ` Chosen: ${names}.`}
      </p>
      <div className="section-title" style={{ margin: 0 }}>
        Bluffs ({bluffs.length}/3): any good characters
      </div>
      <CharacterGrid
        choices={script.characterIds
          .map(getCharacter)
          .filter((c) => (c.team === 'townsfolk' || c.team === 'outsider') && c.id !== 'lunatic')
          .map((c) => ({ character: c, selected: bluffs.includes(c.id) }))}
        onPick={(c) => toggle(c.id)}
      />
    </div>
  );
}
