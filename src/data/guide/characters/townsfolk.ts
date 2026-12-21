import type { CharacterGuide } from './types';

export const TOWNSFOLK_GUIDE: Readonly<Record<string, CharacterGuide>> = {
  steward: {
    tip: 'A single trusted contact can give the town a place to start.',
    run: [
      'Choose a player who registers as good. Mark that person before the Steward wakes.',
      'Point to them once on the first night. Give no character token or explanation.',
    ],
    edge: ['The result is a snapshot. A later alignment change does not update the Steward.'],
  },
  knight: {
    tip: 'Rule out two Demon candidates without clearing their teams.',
    run: [
      'Choose two players who register as something other than the Demon.',
      'Show those two players together on the first night. The Knight gets no distinction between them.',
    ],
    edge: ['Minions qualify. Becoming the Demon later does not invalidate the initial result.'],
  },
  noble: {
    tip: 'The clue is a set of three with exactly one evil registration.',
    run: [
      'Choose one player who registers evil and two who register good. Mark all three.',
      'Point to them on the first night without signalling which is which. Avoid always pointing to evil last.',
    ],
    edge: [
      'The single evil player could be a Minion, Demon or another evil player. Don’t silently substitute a count of evil characters.',
    ],
  },
  shugenja: {
    tip: 'A direction tells the player which side reaches evil first.',
    run: [
      'From the Shugenja’s seat, count seats outward in both directions until you reach someone registering evil.',
      'Signal the shorter direction. If both distances match, choose either direction.',
    ],
    edge: [
      'Agree on a clear clockwise gesture before play. Take the circle from above, regardless of which way you face.',
    ],
  },
  pixie: {
    tip: 'A convincing duplicate claim can lead to a real ability.',
    run: [
      'Pick an in-play Townsfolk. Show that character to the Pixie privately and mark the original player.',
      'When the original dies, judge whether the Pixie made a genuine effort to pass as that character. If so, give the Pixie its ability.',
    ],
    edge: [
      'Judge their effort in context. They need not persuade the actual Townsfolk or win a public vote.',
    ],
  },
  bountyhunter: {
    tip: 'A trail of evil leads costs good a teammate at setup.',
    run: [
      'Make one Townsfolk evil and privately tell them. Show the Bounty Hunter one player registering evil and mark the lead.',
      'When the marked player dies, show a new evil player that night if one is available. Move the mark.',
    ],
    edge: [
      'Other deaths do not advance the trail. The evil Townsfolk still has a Townsfolk ability.',
    ],
  },
  highpriestess: {
    tip: 'Direct a conversation that could open up an important line of enquiry.',
    run: [
      'Each night consider which conversation could most help the High Priestess understand the game.',
      'Point to one player. Leave the reason and what questions to ask for the High Priestess to discover.',
    ],
    edge: [
      'The pointer can lead to a liar, a witness or someone in need of an ally. It carries no guarantee of alignment.',
    ],
  },
  balloonist: {
    tip: 'Consecutive clues cross character types. The player supplies the interpretation.',
    run: [
      'Choose whether to add an Outsider at setup. On the first night show a player and record their type.',
      'On later nights show someone registering as a different type from the previous clue. Point to the player without naming the type.',
    ],
    edge: [
      'A dead player is a possible clue. The sequence can return to a type after one intervening night.',
    ],
  },
  general: {
    tip: 'Give your honest assessment of who is ahead right now.',
    run: [
      'Each night weigh likely votes, information, remaining abilities and the routes each team still has to victory.',
      'Signal good, evil or an even contest. Explain those three signals to the player before you need them.',
    ],
    edge: [
      'A head count alone can be misleading. Judge the position using what the players know as well as the grimoire.',
    ],
  },
  preacher: {
    tip: 'Keep a growing list of Minions whose abilities are switched off.',
    run: [
      'Each night take a choice. If they choose a Minion, tell that Minion privately and mark them.',
      'Suspend the marked abilities while the Preacher is alive and functioning. Keep earlier marks as the list grows.',
    ],
    edge: [
      'Choosing a non-Minion gives no confirmation. If the Preacher stops functioning, check all the affected Minions.',
    ],
  },
  villageidiot: {
    tip: 'Several investigators may share a name, but one extra copy is unreliable.',
    run: [
      'Include up to two extra copies in Townsfolk slots. If you use extras, mark one copy drunk.',
      'Take each player’s choice separately each night. Signal the chosen player’s alignment according to the investigator’s condition.',
    ],
    edge: [
      'The built-in drunk stays marked even if someone poisons a different copy. They need not get a wrong answer every time.',
    ],
  },
  king: {
    tip: 'The Demon knows a potentially powerful late source of information.',
    run: [
      'Show the Demon who the King is during the initial introductions.',
      'At the King’s turn each night compare the dead and living counts. Once the dead are at least as numerous, show the character of a living player.',
    ],
    edge: [
      'Show a character token. Leave the owner of the token unidentified. Check the counts again each night after resurrections.',
    ],
  },
  cultleader: {
    tip: 'Their neighbours can change which side benefits from forming a cult.',
    run: [
      'Each night set the Cult Leader’s alignment to that of a living neighbour. Tell them of a change.',
      'Once each day they may call for a cult publicly. If every good player joins, the Cult Leader’s current team wins.',
    ],
    edge: [
      'Count the choices of dead good players too. Keep alignment details private if the attempt fails.',
    ],
  },
  acrobat: {
    tip: 'A death can reveal that someone else was impaired overnight.',
    run: [
      'Each night after the first, take one choice. Check the target’s current drunkenness and poisoning.',
      'Watch for later changes that night too. If the chosen player is or becomes impaired, resolve the Acrobat’s death.',
    ],
    edge: [
      'The ability tests the chosen player. Ordinary false information from another rule alone does not make them drunk or poisoned.',
    ],
  },
  lycanthrope: {
    tip: 'A successful good kill replaces the Demon’s kill for the night.',
    run: [
      'Mark one good player to register evil while the Lycanthrope lives. After night one, take a living target each night.',
      'If the target registers good and dies to this ability, prevent the Demon’s kill tonight.',
    ],
    edge: [
      'A failed attack leaves the Demon able to kill. Remember the marked good player also registers evil for other abilities.',
    ],
  },
  alsaahir: {
    tip: 'A complete public identification of Demon and Minion players can end the game.',
    run: [
      'Listen for one clear public guess each day. Have the speaker specify which people are Demons and which are Minions.',
      'Check both lists, including dead characters. End the game for good if the functioning Alsaahir has the complete answer.',
    ],
    edge: [
      'They need the player categories. Exact Minion character names are unnecessary. Acknowledge bluffs and failed guesses the same way.',
    ],
  },
  engineer: {
    tip: 'The Engineer can rewrite one part of the evil team once.',
    run: [
      'When they use the ability at night, ask for a new Demon character or the set of Minion characters.',
      'Keep the Demon and Minion players in their respective categories. Assign the chosen characters and privately notify anyone who changed.',
    ],
    edge: [
      'A character already present stays with its player. Do not give the Engineer a report of who changed.',
    ],
  },
  nightwatchman: {
    tip: 'One person can receive a direct identity reveal from you.',
    run: [
      'At night offer the unused choice. Mark it spent when the Nightwatchman points to someone.',
      'Wake the recipient, show the Nightwatchman token and identify the person who sent the signal.',
    ],
    edge: [
      'A normal use establishes character identity at that moment. No reciprocal reveal goes to the Nightwatchman.',
    ],
  },
  huntsman: {
    tip: 'Find the Damsel before a Minion does.',
    run: [
      'Include the Damsel at setup. At night accept one optional choice of a living player.',
      'If the choice is the Damsel, change them into an unused Townsfolk and show them their new token.',
    ],
    edge: [
      'A miss still spends the attempt. Keep the outcome private and handle the new ability at the right time.',
    ],
  },
  fisherman: {
    tip: 'Offer one useful piece of advice tailored to a real decision.',
    run: [
      'During a private daytime visit, establish that they wish to spend the ability.',
      'Give a short, actionable suggestion to help their team. Think about what they can realistically do before the game ends.',
    ],
    edge: [
      'Advice can point to a conversation or strategy. Avoid promising a result you cannot guarantee.',
    ],
  },
  princess: {
    tip: 'Getting their nominee executed on their first day can buy a night without a Demon kill.',
    run: [
      'Track whom the Princess nominates on their first day and who is actually executed.',
      'If those players match, check the Princess’s ability at night and prevent the Demon’s kill while it works.',
    ],
    edge: [
      'The execution is the trigger. A different cause of death can still leave the town with bad news at dawn.',
    ],
  },
  alchemist: {
    tip: 'A Townsfolk works with a Minion power, creating a good reason for suspicious behaviour.',
    run: [
      'Choose a suitable Minion ability. Check the pair’s jinx and tell the Alchemist which power they have.',
      'Run the granted ability at its usual time. You can ask the Alchemist to pick differently when they use it.',
    ],
    edge: [
      'They remain a Townsfolk. Check what an effect asks about before counting them as a Minion.',
    ],
  },
  cannibal: {
    tip: 'The last person killed by execution determines the ability they are trying to work out.',
    run: [
      'After each execution check for an actual death. Replace the borrowed ability with that of the newly killed player.',
      'For an evil victim, poison the Cannibal until a good player dies by execution. Simulate the information or choices as needed.',
    ],
    edge: [
      'Keep the identity of the borrowed power hidden. An execution that leaves someone alive does not replace it.',
    ],
  },
  amnesiac: {
    tip: 'Design a useful mystery power whose effects give the player a fair chance to discover it.',
    run: [
      'Write a precise trigger and effect before play. Decide what signals or choices the player will encounter.',
      'Run that effect consistently. Once each day hear their private theory and tell them how close it is.',
    ],
    edge: [
      'Reward good deductions even if the player uses different words. Give clues that distinguish one theory from another.',
    ],
  },
  farmer: {
    tip: 'A night death passes the character to another good player.',
    run: [
      'When the Farmer dies at night, choose a living good player to take over.',
      'Replace their character and privately show them the Farmer token. End the ability they previously had.',
    ],
    edge: [
      'Daytime deaths cannot start the chain. A new Farmer can pass the role again on a later night.',
    ],
  },
  choirboy: {
    tip: 'The King can be bait for a very informative Demon kill.',
    run: [
      'Include the King. Show the Demon the King as usual. Keep the Choirboy’s identity private.',
      'If the Demon kills the King, wake the functioning Choirboy and point to the Demon.',
    ],
    edge: [
      'Check the cause of death. Executing the King or losing them to a Minion does not satisfy this trigger.',
    ],
  },
  banshee: {
    tip: 'A Demon kill creates a publicly known voter and nominator among the dead.',
    run: [
      'If the Demon kills the Banshee, tell the group who it was when you announce the death.',
      'Track up to two nominations from them each day. Count their votes twice per nomination when used together.',
    ],
    edge: [
      'This continuing power does not consume ordinary dead votes. A death by execution alone gives no such power.',
    ],
  },
  magician: {
    tip: 'Insert one good player into each side of the evil introductions.',
    run: [
      'Show the Demon the real Minions plus the Magician, all presented as Minions.',
      'Show the Minions both the real Demon and the Magician as apparent Demons. Leave the ambiguity unresolved.',
    ],
    edge: [
      'The Magician receives no ordinary evil introduction. Keep their actual character and alignment unchanged.',
    ],
  },
  poppygrower: {
    tip: 'Evil players start without knowing their partners.',
    run: [
      'Skip the part of the introductions which identifies the Demon and Minions to each other. Give the Demon their ordinary bluffs if due.',
      'When a functioning Poppy Grower dies, give the evil players their missing introductions that night.',
    ],
    edge: [
      'A daytime death waits for night. Check the Poppy Grower’s condition at death before revealing partners.',
    ],
  },
  atheist: {
    tip: 'The puzzle is whether the Storyteller is the opponent.',
    run: [
      'With the Atheist in the bag, set up without evil characters. Plan plausible inconsistencies that attentive players can discover.',
      'Allow a living player to nominate you. If you are executed with the Atheist in play, good wins, even if the Atheist died.',
    ],
    edge: [
      'When the sheet permits an Atheist but none is in play, executing the Storyteller instead wins for evil. Make the risk clear up front.',
    ],
  },
};
