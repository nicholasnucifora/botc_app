import { getCharacter } from '../../data/characters';
import { CharacterToken } from './CharacterToken';
import type { SeatReminder } from './SeatCircle';
import { markText, rimLayout } from './reminderLayout';

/** Reserve the foot for the ribbon and keep room for the player's name.
 * On dead seats the vote already occupies the lower right. */
export function ReminderTokens({ marks, vote }: { marks: readonly SeatReminder[]; vote: boolean }) {
  const { corners, visible, extra } = rimLayout(marks, vote);
  return (
    <>
      {visible.map((mark, i) => (
        <span
          aria-hidden="true"
          key={mark.key}
          className={'mini-mark ' + corners[i]}
          data-poison={mark.poison || undefined}
          title={markText(mark)}
        >
          <CharacterToken character={getCharacter(mark.characterId)} size="100%" tight />
        </span>
      ))}
      {extra.length > 0 && (
        <span
          aria-hidden="true"
          className={'mini-mark more ' + corners[visible.length]}
          title={extra.map(markText).join(', ')}
        >
          +{extra.length}
        </span>
      )}
    </>
  );
}
