import type { CharacterGuide } from './types';

export const OUTSIDER_GUIDE: Readonly<Record<string, CharacterGuide>> = {
  hermit: {
    tip: 'Several Outsider abilities operate on the same person at once.',
    run: [
      'List every other Outsider on the sheet. Apply the Hermit’s optional reduction in Outsider count and check any printed jinxes.',
      'Track each borrowed rule separately, including first-night choices and passive effects. Tell the Hermit what to do at the relevant times.',
    ],
    edge: [
      'Abilities come from the public list. Leaving an Outsider out of the bag does not remove its effect from the Hermit.',
    ],
  },
  ogre: {
    tip: 'They pick a friend before finding out which side they are really helping.',
    run: [
      'On their first night ask the Ogre to point to someone else. Mark that player.',
      'Set the Ogre to the chosen player’s alignment without revealing it. Do this even if the Ogre is drunk or poisoned.',
    ],
    edge: [
      'The change happens at the choice. Later changes to the friend’s alignment do not automatically transfer.',
    ],
  },
  golem: {
    tip: 'One nomination doubles as an immediate attack on a non-Demon.',
    run: [
      'On the Golem’s first nomination, mark the use. If the nominee does not register as the Demon, resolve their death immediately.',
      'Announce any death and proceed with the nomination. If the target survives, continue without confirming why.',
    ],
    edge: [
      'The Golem must refrain from nominating again even when nobody died. A death before voting is separate from execution.',
    ],
  },
  plaguedoctor: {
    tip: 'A death hands you a Minion power to run yourself.',
    run: [
      'At death choose a Minion ability from the sheet. Check its specific jinxes and mark when it begins.',
      'Make the decisions for the power at its ordinary times. Record any targets so you can end effects correctly.',
    ],
    edge: [
      'You receive an ability. Do not add a new player to the evil team or reveal your choice to town.',
    ],
  },
  hatter: {
    tip: 'A death can replace several evil abilities in a single night.',
    run: [
      'When the Hatter dies, offer each Minion and Demon the option to change that night.',
      'Take their choices privately. Minions choose Minion characters and Demons choose Demons. Update the grimoire and check new starting abilities.',
    ],
    edge: [
      'A player can stay as they are. Track changes by player so later clues refer to the right time.',
    ],
  },
  politician: {
    tip: 'Someone who deliberately sinks their own team can earn a last-minute switch.',
    run: [
      'Watch which decisions actually shape the losing team’s defeat. Resolve the ordinary winning team first.',
      'If the Politician was the player most responsible for their team losing, switch their alignment and give them the win.',
    ],
    edge: [
      'Mere participation in a losing vote is weak evidence. A dead Politician can qualify for a decisive earlier play.',
    ],
  },
  zealot: {
    tip: 'A compulsory hand makes votes harder to control while town is large.',
    run: [
      'Before each nomination count the living. With five or more alive, a functioning Zealot must vote.',
      'Let the player manage their own hand. Below five living, they can choose normally.',
    ],
    edge: [
      'A dead Zealot follows ordinary dead voting rules. Avoid revealing the character by prompting them publicly.',
    ],
  },
  damsel: {
    tip: 'The Minions share one attempt to identify a vulnerable player.',
    run: [
      'Privately let every Minion know a Damsel is in play. Keep the identity hidden.',
      'For a public Minion guess, mark the shared chance spent. If the guess identifies the functioning Damsel, their team loses immediately.',
    ],
    edge: [
      'A bluff by a non-Minion cannot spend the real chance. Handle unsuccessful claims without confirming who made a real attempt.',
    ],
  },
  snitch: {
    tip: 'Minions can have plausible safe claims before speaking with their Demon.',
    run: [
      'Prepare three out-of-play good characters for each Minion.',
      'Privately show each Minion their bluff tokens as part of the initial information.',
    ],
    edge: [
      'You can give different sets to different Minions. Keep track of what you actually showed them.',
    ],
  },
  heretic: {
    tip: 'Work out who would win normally, then reverse the result.',
    run: [
      'Keep the Heretic in mind for every way the game could end, including special victories.',
      'When a win occurs, check whether the Heretic ability works and reverse the result once before announcing it.',
    ],
    edge: [
      'Death alone does not stop this power. An impairment at the deciding moment can matter.',
    ],
  },
  puzzlemaster: {
    tip: 'One lasting drunk is the key to a single Demon guess.',
    run: [
      'Choose the drunk player and mark them. Maintain their drunkenness even after the Puzzlemaster dies.',
      'Take one guess at who is drunk. Point to the Demon on a correct guess and give a false Demon identification on a miss.',
    ],
    edge: [
      'Check against your original marked player. Someone drunk for a different reason does not solve the puzzle.',
    ],
  },
};
