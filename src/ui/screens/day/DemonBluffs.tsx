import { PlayerMode } from '../night/PlayerMode';
import { EvilInfoView } from '../night/PlayerCards';

/**
 * The Demon's bluffs, if they ask to see them again by day: on a screen of their own, nothing
 * else on it, and only the Storyteller's press-and-hold goes back to the grimoire.
 */
export function DemonBluffs({ bluffs, onDone }: { bluffs: readonly string[]; onDone: () => void }) {
  return (
    <PlayerMode onStorytellerUnlock={onDone} holdLabel="Storyteller: hold to go back">
      <EvilInfoView card={{ minions: [], bluffs: [...bluffs] }} />
    </PlayerMode>
  );
}
