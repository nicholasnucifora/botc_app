/**
 * What the guide says about one character, in our own words (from the rules docs, which cite the
 * official wiki's character pages). Add edge cases here as they come up in play.
 */
export interface CharacterGuide {
  /** What it means for the game, and for a bag: a sentence or two. */
  tip: string;
  /** How to run it: what you do, and when. */
  run: readonly string[];
  /** Edge cases and rulings: drunk or poisoned, odd choices, how it meets other characters. */
  edge: readonly string[];
}
