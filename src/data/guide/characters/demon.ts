import type { CharacterGuide } from './types';

export const DEMON_GUIDE: Readonly<Record<string, CharacterGuide>> = {
  yaggababble: {
    tip: 'Public uses of a secret phrase give you a budget of possible deaths.',
    run: [
      'Privately give the Demon a short phrase they could plausibly say at the table. Count public uses by that player during the day.',
      'For each use decide whether to cause a death and whom it should affect. Reset the count for the next day.',
    ],
    edge: [
      'A private whisper does not count. The Demon controls the opportunities while you choose the victims.',
    ],
  },
  lilmonsta: {
    tip: 'The role of Demon moves with the baby, while players keep their own characters.',
    run: [
      'Replace the normal Demon token with an extra Minion. Each night wake the Minions together to choose a babysitter.',
      'Mark who holds the baby and tell them. From the second night choose whether a player dies and who that is.',
    ],
    edge: [
      'The babysitter counts as the Demon as well as having their own ability. Check who has the baby when a death occurs.',
    ],
  },
  ojo: {
    tip: 'The Demon targets a character rather than a seat.',
    run: [
      'After the first night take a character choice. Check the grimoire for the chosen character.',
      'If present, resolve the attack on its holder. If absent, choose the victim yourself.',
    ],
    edge: [
      'A living target surviving protection does not turn a correct character guess into a miss. Never report which kind of choice it was.',
    ],
  },
  kazali: {
    tip: 'The Demon appoints their Minions at the start of the game.',
    run: [
      'Build the initial deal without the usual Minion tokens. Set the Outsider count and plan how many Minions are needed.',
      'On night one ask the Kazali to match players to legal Minion characters. Replace their tokens and privately tell each recruit. On later nights take a normal attack.',
    ],
    edge: [
      'Review pair restrictions before accepting choices. Recheck which good characters are now absent when preparing Demon bluffs.',
    ],
  },
  legion: {
    tip: 'Most players share the Demon role. Evil needs good participation to execute.',
    run: [
      'Build a large Legion majority with a small good team. Introduce the Legion players to each other.',
      'After the first night choose whether someone dies. At each execution check secretly for a good vote on that nomination.',
    ],
    edge: [
      'Legion can register as a Minion too. A high vote total alone cannot make an all-evil execution work.',
    ],
  },
  lordoftyphon: {
    tip: 'The starting evil characters form a continuous block around their Demon.',
    run: [
      'Include an extra Minion. Arrange the evil characters in consecutive seats, with the Lord inside the line and a Minion on either side.',
      'Set the Outsider count, inform the evil team and run a normal single attack each night after the first.',
    ],
    edge: [
      'The line wraps around the circle. It constrains the starting arrangement. Do not move players to repair gaps after deaths.',
    ],
  },
  lleech: {
    tip: 'The Demon’s survival is tied to a secretly poisoned host.',
    run: [
      'On the first night take the host choice, mark that player and apply poison. Keep this separate from the attacks on later nights.',
      'While the ability works the Lleech survives as long as the host lives. When the host dies, resolve the Lleech’s death too.',
    ],
    edge: [
      'An execution of the Lleech can therefore succeed as an execution without killing anyone. Its ordinary attack targets do not become new hosts.',
    ],
  },
  alhadikhia: {
    tip: 'Three private decisions can cause a very public disaster.',
    run: [
      'After the first night accept three names or a pass. For a trio, call for silence and announce each name, taking a private signal for life or death.',
      'Resolve their choices, including returning dead players who choose life. Check whether all three are alive. If so, resolve death for all three.',
    ],
    edge: [
      'Check actual survival. A protected player who chose death but survived can still leave all three alive.',
    ],
  },
  riot: {
    tip: 'On the third day nominations become a chain of immediate deaths.',
    run: [
      'Track the day carefully. On the third night tell Minions they become Riot and prepare for the third day’s nominations.',
      'Resolve each nominee’s death and immediately ask them to nominate another living player. Count down and make the choice yourself if needed.',
    ],
    edge: [
      'Keep checking victory after deaths. Do not pause for a conventional vote in the middle of the chain.',
    ],
  },
  leviathan: {
    tip: 'Town races to find the Demon with a five-day limit and little room for error.',
    run: [
      'Announce the Leviathan and keep the current day public. Track which players were good at the moment of execution.',
      'A second good player executed gives evil the win. If the Leviathan survives the end of day five, check the deadline victory.',
    ],
    edge: [
      'Count executions, including those that leave the player alive. Executing an evil player does not spend the good team’s allowance.',
    ],
  },
};
