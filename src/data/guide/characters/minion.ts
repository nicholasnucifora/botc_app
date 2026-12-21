import type { CharacterGuide } from './types';

export const MINION_GUIDE: Readonly<Record<string, CharacterGuide>> = {
  mezepheles: {
    tip: 'A secret word can recruit a good player without their knowing in advance.',
    run: [
      'Choose an ordinary word the group might plausibly say. Tell the Mezepheles privately on their first night.',
      'Listen for the first good player to say it. Mark them and change them to evil that night, telling them privately.',
    ],
    edge: [
      'An evil speaker does not take the place of the first good one. There is only one conversion from this use.',
    ],
  },
  harpy: {
    tip: 'One player must try to make a case against another, with both lives at stake.',
    run: [
      'At night take two choices in order. Privately tell the first player whom they must portray as evil tomorrow.',
      'Listen for a real effort. If they break madness, you may kill the first player, the second or both.',
    ],
    edge: [
      'Judge the attempt rather than whether the group agrees. A death from this effect does not use the day’s execution.',
    ],
  },
  fearmonger: {
    tip: 'A public alarm warns town about a private execution target.',
    run: [
      'Each night record one choice. Announce a new target without naming the target or the Fearmonger.',
      'During nominations check whether the Fearmonger personally nominated the current target and got them executed. If so, the target’s team loses.',
    ],
    edge: [
      'Repeating the same choice does not call for a fresh alarm. Another person making the nomination breaks the winning condition.',
    ],
  },
  psychopath: {
    tip: 'A daytime killer can survive execution by playing rock, paper, scissors.',
    run: [
      'Before nominations open each day, accept one public choice and resolve the victim’s death.',
      'If the Psychopath is executed, have them play rock, paper, scissors against their nominator. Only a loss kills them.',
    ],
    edge: [
      'A draw lets them live. The execution still happened, so surviving does not reopen normal execution voting.',
    ],
  },
  wizard: {
    tip: 'Negotiate a single wish with a clear effect, a possible cost and a clue.',
    run: [
      'Hear the exact request privately. Ask about timing and scope, then decide what you can grant without spoiling the contest.',
      'If you grant it, agree any price and plan a discoverable clue. Record how long the effect lasts and who needs to know.',
    ],
    edge: [
      'The wording is a conversation. You can decline an impossible request or propose a smaller one. Avoid making every earlier deduction useless.',
    ],
  },
  widow: {
    tip: 'One early look at the grimoire buys a lasting poison, but good gets a warning.',
    run: [
      'On the Widow’s first night, show the grimoire and take one poisoning choice. Mark it.',
      'Privately tell one good player a Widow is in play. Keep the Widow’s identity and poisoned target secret.',
    ],
    edge: [
      'Track whether the Widow still has a working ability. The warning does not identify the victim.',
    ],
  },
  xaan: {
    tip: 'The starting Outsider count sets a single night of mass poisoning.',
    run: [
      'Set the Outsider count during setup and write that number as X. Keep the value hidden.',
      'On night X poison all Townsfolk, including those acting early. Keep the effect through the following day until dusk.',
    ],
    edge: [
      'Outsiders do not become poisoned just because they are good. Later deaths do not move the scheduled night.',
    ],
  },
  marionette: {
    tip: 'An evil neighbour of the Demon thinks they drew a good role.',
    run: [
      'Arrange a suitable good-looking token next to the Demon. Privately mark its owner as the Marionette and inform the Demon.',
      'Give the Marionette the experience of their apparent role, with simulated actions and information. Keep their real alignment hidden from them.',
    ],
    edge: [
      'Use the real Minion character for checks of their identity. The apparent good power cannot actually affect the game.',
    ],
  },
  wraith: {
    tip: 'A Minion can observe night actions directly.',
    run: [
      'Explain the permission privately. Let the Wraith open their eyes at night and wake them when other evil players wake.',
      'Use silent signals and keep the physical grimoire and phone under your control. Allow observation of what happens at the table.',
    ],
    edge: [
      'Watching a choice does not give the Wraith a second choice or the acting character’s ability.',
    ],
  },
  summoner: {
    tip: 'There is no starting Demon. One is created during play.',
    run: [
      'Leave the Demon out at setup, provide the Summoner three bluffs and keep track of the approaching third night.',
      'On night three take a player and Demon character. Change that player into the chosen evil Demon and tell them privately.',
    ],
    edge: [
      'Check the jinx for the proposed Demon. The initial absence of a Demon is expected during the summoning period.',
    ],
  },
  goblin: {
    tip: 'A public claim can turn the claimant’s execution into a win.',
    run: [
      'When the Goblin is nominated, listen for an explicit public Goblin claim. Mark it for that day.',
      'If that player is executed today while the claim and ability apply, award their team the win.',
    ],
    edge: [
      'Anyone can bluff this. Avoid confirming a claim at the time, and clear the mark when the day ends.',
    ],
  },
  boomdandy: {
    tip: 'An execution replaces the normal ending of the day with a rapid final choice.',
    run: [
      'If the Boomdandy is executed, resolve the explosion and leave three living players. Make sure the game can continue.',
      'Count down from ten. Have all players point and kill the player with the most fingers on them at the end.',
    ],
    edge: [
      'Pointing is separate from a vote or execution. A tie ends the day without a pointing death.',
    ],
  },
  vizier: {
    tip: 'A publicly known Minion can force an execution with help from a good voter.',
    run: [
      'Announce the Vizier publicly. While their ability works they cannot die during the day.',
      'After each vote check for a good voter and give the Vizier the opportunity to force immediate execution without signalling eligibility.',
    ],
    edge: [
      'A high total alone is insufficient. Track actual voters privately. An unsuccessful demand can give the group information.',
    ],
  },
  organgrinder: {
    tip: 'Hidden voting removes the town’s running picture of who is winning.',
    run: [
      'At night ask whether the Organ Grinder wants to be drunk until dusk. With a working ability have everyone close their eyes for voting.',
      'Keep voters, totals and the current leader private. Announce the eventual execution. Track dead votes privately until day’s end.',
    ],
    edge: [
      'When the Organ Grinder is drunk, conduct voting normally. Avoid explaining why the voting method changed.',
    ],
  },
  boffin: {
    tip: 'The Demon secretly gains an extra good character ability.',
    run: [
      'Choose an out-of-play good ability and check its jinx. Privately show the selection to both the Boffin and the Demon.',
      'Run the extra power for the Demon at its usual times. Track the Boffin’s condition separately from the Demon’s.',
    ],
    edge: [
      'The Demon keeps their own character. Even a drunk or poisoned Demon has the extra power while the Boffin grants it.',
    ],
  },
};
