import { useGameStore } from '../../app/gameStore';
import { playersIn } from '../../engine/day/note';
import type { GameState } from '../../engine/model/state';
import { NoteParts } from './NoteParts';
import { TermText } from './Terms';

/**
 * One of the app's messages, with each player in it shown by their photo and name, so they're
 * easy to spot (and never "seat 4"). Players are the open game's, unless `state` says otherwise
 * (the game review shows a game as it was).
 */
export function RichText({
  text,
  state,
  terms = false,
}: {
  text: string;
  state?: GameState;
  /** Dot the words that need explaining ("dusk", "register as"). Not inside a button. */
  terms?: boolean;
}) {
  const open = useGameStore((s) => s.state);
  const game = state ?? open;
  if (!game) return terms ? <TermText text={text} scope="app" /> : text;
  return <NoteParts parts={playersIn(text, game)} state={game} roleIcons={false} terms={terms} />;
}
