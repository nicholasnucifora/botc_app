import type { CharacterGuide } from './types';

export const STORYTELLER_GUIDE: Readonly<Record<string, CharacterGuide>> = {
  djinn: {
    tip: 'Jinxes are automatic. Every game on the same sheet uses the same rules, whoever draws the characters.',
    run: [
      'A jinx is a published rule for two characters on the same sheet. It never adds a character to the bag. None of the three standard editions needs one on its own.',
      'Check any setup restrictions before dealing. Read every matching pair and rule aloud, even if nobody drew either character. That keeps the bag secret.',
      'The app finds every matching pair automatically. Apply the rule when it comes up. If it says “might”, you still decide what happens.',
    ],
    edge: [
      'Pit-Hag and Heretic can share a sheet, but only one can be in play. Check the bag and any later character changes.',
      'If a Spy is or has been in play, the Damsel is poisoned. A Minion who read their token in the grimoire can’t win with that guess.',
      'A Slayer can kill the Lleech’s host with a shot. If that happens, resolve the Lleech’s death too.',
      'For a rule you’ve invented yourself, look up the Bootlegger.',
    ],
  },
  buddhist: {
    tip: 'Give newcomers the first two minutes to lead each day’s conversation.',
    run: [
      'Before play, agree who counts as a veteran and name them. Start the two minutes as the day begins.',
      'Veterans listen, even in private chats. Let everyone know when the quiet time ends. It comes out of the normal discussion timer.',
    ],
    edge: [
      'Restart the listening period each morning. Pausing the discussion clock preserves the time already spent.',
    ],
  },
  doomsayer: {
    tip: 'A living player can call for a death on their side without naming a victim.',
    run: [
      'Announce the Doomsayer when you add it. During discussion or nominations, any living player can publicly call once per game while at least four are alive. Travellers count.',
      'Tap Someone called the Doomsayer in Things to watch and pick the caller. You can also tap the caller in the grimoire and choose Called the Doomsayer.',
      'Choose a living player on their team, including the caller if you wish. Check the outcome and confirm. Announce who died without revealing teams. The usual execution is still available.',
    ],
    edge: [
      'The Spy can count as good and the Recluse as evil while their abilities work. Decide how the caller registers first. The circle shows who can count as the same team.',
      'If protection saves the person you chose, the call is still spent. Changing characters or coming back to life doesn’t give the caller a second use. Tap their seat to see when they called.',
      'A Zombuul who looks dead counts as dead here. At three living players, calls stop. If the count rises again, unused calls are available again.',
    ],
  },
  duchess: {
    tip: 'Ask for volunteers during the day. The players agree on the three visitors. You choose which one hears a wrong number.',
    run: [
      'Announce the Duchess at the start. A show of hands or telling you directly is enough. Nobody has to leave their seat. Let players change their minds until dusk.',
      'Open Things to watch and tap Record visitors. Mark everyone who volunteers, even a fourth person. Tap again if someone withdraws. You can choose the false recipient privately now or when the visit starts.',
      'Day one’s volunteers visit on night two. Count how many of the three are evil, including the person hearing the answer. Pick a different number from zero to three for one visitor. Keep that decision secret.',
      'Wake one at a time. Show the Duchess and their number on the phone or with the token and your fingers. Put them back to sleep before waking the next. Ask for volunteers afresh each day.',
    ],
    edge: [
      'Two or four at dusk? Nobody visits. Let the players settle on three themselves. The first three have no priority and you can’t pick a spare.',
      'Dead players and Travellers can volunteer. A visitor who dies, even by execution, still counts and wakes. If someone leaves the game, check the group again before dusk.',
      'Drunk or poisoned? They still visit. The Duchess gives the numbers, so neither condition creates another false answer. A Vortox doesn’t change them either.',
      'A sober, healthy Spy or Recluse may count as the other team, even when dead. Choose one count for the whole visit. A drunk or poisoned Spy or Recluse counts as their real team.',
      'Run the visitors’ own abilities separately as usual. A Duchess visit alone doesn’t count as waking for the Chambermaid. If you remove the Duchess, tell everyone.',
    ],
  },
  ferryman: {
    tip: 'Give the dead another chance to vote when the final day arrives.',
    run: [
      'Announce the Ferryman when you add it. At dawn, decide if this is likely to be the last day. The app asks when three players are left. For an earlier day, open the Ferryman question at dawn or in the day grimoire.',
      'When you confirm, the app returns all missing votes together. Read the names aloud and hand each of those players one vote token.',
      'On either day circle, gold means available and a crossed token means used. Tap or click a dead player to check their vote. Double-tap or double-click to correct a manual mark.',
    ],
    edge: [
      'Someone who saved a vote still has just one. Past votes and gifts to the Beggar stand. Returning votes does not bring anyone back to life.',
      'Votes spent on the final day stay spent. Even if the game goes another day, the Ferryman only returns votes once.',
    ],
  },
  fibbin: {
    tip: 'One good player’s information can be wrong once, even on a sheet with little other misinformation.',
    run: [
      'Before night one, tell everyone there is a chance of a single false result. Choose a particular piece of information a good player would receive.',
      'Tap Use Fibbin before giving the answer. Choose a plausible wrong answer. Once you record it, the grimoire marks who received it and the prompts stop. You may leave it unused.',
    ],
    edge: [
      'The player keeps their ability. Future answers follow the ordinary rules. This is a legal false answer, so leave it in place.',
      'A Savant could get two true statements or two false ones. A Grandmother could learn a different character for their actual grandchild. A Monk still protects normally.',
    ],
  },
  fiddler: {
    tip: 'You can call a final contest at any time, even on night one, if time runs out or the game stalls.',
    run: [
      'Open Fabled & Loric in the private grimoire by day or at night. Choose Fiddler and tap Read aloud. Announce the rule and any deadline, then tap Announced · Continue. Keep playing until you need to end.',
      'Choose Fiddler contest under What happened today? during discussion or nominations, or in the night grimoire. You can also tap the Demon in either private grimoire. Calling it stops all abilities.',
      'Ask everyone to close their eyes. Wake the Demon alone to point or tap someone on the opposite team. Check the choice privately, put the Demon back to sleep and wake everyone. Announce just the two names.',
      'Give them a minute or two to speak. Take a show of hands for each contestant. The player with more hands wins for their whole team. Evil wins a tie.',
    ],
    edge: [
      'The Storyteller decides when to call it. The Demon only chooses an opponent once you do. A good Demon must choose an evil player.',
      'Both contestants may vote for themselves. The rules call for two shows of hands and leave voting for both open. Tell the table how you’ll count before you start. The app accepts a hand in both counts.',
      'A dead player or a Traveller can be challenged. Anyone still at the table can vote, even after spending their dead vote. Ignore voting abilities such as the Voudon and the Thief.',
    ],
  },
  hellslibrarian: {
    tip: 'Use this when people keep talking over the vote count, a rules explanation or another moment when everyone needs to hear you. A warning can be enough.',
    run: [
      'Announce Hell’s Librarian when it enters play. Say when you need quiet and for how long. Give everyone a fair chance to hear the request.',
      'If someone keeps interrupting, tap them in the private grimoire by day or night and choose Broke silence. You can let it go, decide later or set a reminder.',
      'Try a small consequence, such as sitting out one vote. Adapt a suggestion or write your own. Pick when to see it and dismiss it once you’ve acted.',
    ],
    edge: [
      'You handle changes to votes, nominations and information yourself. For a Demon attack, you can decide whether to stop or redirect it after the Demon chooses.',
      'Death is a severe option. Review immediate death shows who would survive, what happens next and whether the game ends. Confirm only if you want that outcome.',
      'Dead players can still interrupt. Give them a separate reminder if needed. Removing Hell’s Librarian clears its outstanding reminders.',
    ],
  },
  revolutionary: {
    tip: 'Two neighbours can trust each other and help one another play. Everyone knows who the pair are. Keep their alignment private.',
    run: [
      'Ask both privately if they want this. In the setup grimoire, choose the first player and then their immediate neighbour. Before anyone draws, say “Steve and Alex are Revolutionaries. They share a team. Once this game I can make one of them appear to be another character, on the other team, or both, to one ability.”',
      'Choose Random for the team to let Steve’s first token decide it. In Hand out characters, choose how Alex gets a matching token. With I’ll choose, take the phone back and pick it yourself, as you would with a physical bag.',
      'For a hands-free deal, choose Random under Second character and Pass it on. Steve can hand the phone straight to Alex. If Steve draws the Monk, Alex draws from the remaining good characters, including Outsiders.',
      'Good and Evil are house rules. Both players draw from the chosen team, including on re-rolls. The pair’s setting takes priority over individual preferences.',
      'Before night one, ask them privately how they want to wake. With Together, wake both whenever either wakes. If Steve is the Empath, Alex can see the number and help interpret it. They can share roles, make decisions together or individually and vote separately. With Separately, wake just the person whose turn it is. Change this in the private grimoire if they prefer.',
      'You have one optional use between them. Suppose Steve is the Monk and dies by execution. At the Undertaker step, tap Use Revolutionary and pick Chef. Even a sober Undertaker can learn Chef. Steve stays the Monk. An ordinary night death gives the Undertaker no check.',
      'For an ability you resolve yourself, open the private grimoire and tap Record a check at the table. Pick one partner and the character, team or both that the ability saw. Do this once for that check. The app keeps the record for you.',
    ],
    edge: [
      'The Chambermaid only counts people who woke for their own abilities. If Alex is the Soldier and woke just to help Steve the Empath, checking both gives a count of one.',
      'Use one pair per game. If one draws the Lunatic, their partner gets a good character. Sharing information may help the Lunatic figure it out.',
      'The Matron moves the marks with the players. The app keeps Steve and Alex paired even if separated. Try to keep them together if they need each other’s support. Death or a change of character does not pass the mark to a new neighbour.',
      'A real change of team is a separate decision. If an ability would turn one of them, you can let it change both or have the ability fail. Tell them privately if their team changes. This does not use the false registration.',
    ],
  },
  sentinel: {
    tip: 'Players have to allow for an Outsider count one either side of the usual number.',
    run: [
      'Calculate the normal count with the other setup changes. Decide whether to exchange one Townsfolk and one Outsider in either direction or leave it alone.',
      'Tap the Outsider count in the bag to see the changes. Choose −1, Same or +1 to set the Sentinel’s effect, or leave it on Auto to follow your picks.',
      'Announce the possible variation. Keep your actual choice secret.',
    ],
    edge: [
      'You can’t remove an Outsider if there are none left.',
      'With nine players in Trouble Brewing, the Baron takes you from two Outsiders to four. You can keep four or drop to three. There are only four different Outsiders on the sheet, so you can’t add a fifth by using the Drunk twice.',
    ],
  },
  spiritofivory: {
    tip: 'With 8 players, you normally have 1 Demon and 1 Minion. That’s 2 evil players. Spirit of Ivory lets the team grow to 3 and stops a fourth joining.',
    run: [
      'Use the usual bag. Add the Demon and Minion counts on the setup sheet, then add one for the limit. Announce the limit. Keep the current count private.',
      'In Bad Moon Rising, the Goon can turn evil if an evil player picks them first at night. In Sects & Violets, the Fang Gu can turn a good Outsider into an evil Demon.',
      'Check the private grimoire. Dead evil players still count. Travellers are separate. At the limit, a good player stays good. If someone turns good, there’s room again.',
    ],
    edge: [
      'You can usually leave this out of Trouble Brewing. The Scarlet Woman is already evil when she takes over. A Recluse who appears evil to someone is still good.',
      'The Snake Charmer can still swap teams with the Demon at the limit. One joins evil and one leaves.',
      'On a mixed script, if the evil team is full, a good Outsider can die from a Fang Gu attack. The Fang Gu keeps its jump. It can still jump to an already evil Outsider.',
    ],
  },
  toymaker: {
    tip: 'Even in a five or six player game, Minions and Demon know each other. The Demon must take at least one night off.',
    run: [
      'Announce the rule. Wake the Minions together and show them the Demon. Put them back to sleep. Wake the Demon separately to see the Minions and three bluffs, characters out of play that they can claim to be.',
      'The Demon can tap Do not attack. If they shake their head instead, choose They signalled no attack. Confirm the choice when you have the phone back.',
      'If an attack could end the game before they pass, leave the Demon asleep and confirm the forced night off. This usually happens with three alive, or four for the Shabaloth.',
    ],
    edge: [
      'Attacking a dead player, a Soldier or someone protected by the Monk still counts as attacking. The Exorcist keeping the Demon asleep also leaves the pass outstanding.',
      'The requirement follows the game if the Demon changes. Check the private night grimoire for the record. Let the new Demon work out what happened.',
      'A voluntary pass charges the Po. A forced night off does not. The Pukka’s earlier poison can still kill. A Lunatic’s choice never settles the real Demon’s pass.',
    ],
  },
  bigwig: {
    tip: 'Each nominee gets one advocate, who risks death for failing to make the case.',
    run: [
      'As soon as someone is nominated, ask them to choose their speaker. A dead player can speak for them.',
      'Give that person the floor until voting starts. Judge whether they genuinely tried to convince the group that the nominee is good.',
    ],
    edge: [
      'Losing the vote is fine. The risk comes from failing to make the argument, and even then you decide whether the speaker dies.',
    ],
  },
  bootlegger: {
    tip: 'Tell the table that this game has a house rule or an unofficial character.',
    run: [
      'Write the exact change before play. Say when it applies, who makes each decision and what happens if it conflicts with a normal rule.',
      'Announce Bootlegger and read your house rules aloud before play. Under Rules, save wording at this location and tap the rules for this game. You apply the effects yourself. The guide keeps the wording handy during play.',
      'Homebrew means unofficial. Sage and published experimental characters are official. Mixing published characters is a custom script and does not itself require Bootlegger. This app groups both options here for convenience.',
      'Under Characters, tap an extra token to put it on the public sheet. The original list stays intact. Tell everyone the name and ability of every addition. Decide separately which tokens go into the private bag.',
    ],
    edge: [
      'For Trouble Brewing plus Sage, tell everyone that Sage is possible and explain its ability. Leave it out of the bag if you like. Someone claiming Sage could be bluffing.',
      'The Djinn announces public jinxes automatically, even if neither character was dealt. Open Extra characters & rules and tap Copy for players to share anything missing from the printed sheet.',
    ],
  },
  gardener: {
    tip: 'Choose who plays each part to suit the group or a particular puzzle.',
    run: [
      'Make a legal bag first. Consider experience, accessibility and which combinations of neighbours will make interesting information.',
      'Seat everyone in the grimoire. Tap Assign characters and drag tokens between players until each person has the role you want. Tap a Traveller to set their team. Tell the group you chose the characters.',
      'Tap Show assigned characters. Pass the phone to the first player clockwise from you. Each person holds to see their own token, hides it and passes the phone on. The phone keeps your assignments. If you gave out tokens in person, choose I’ve told everyone in person.',
    ],
    edge: [
      'Normal setup changes still apply. The Drunk sees their Townsfolk and the Lunatic sees their Demon. Re-rolls and individual team preferences are off for this deal.',
      'Assign Revolutionaries to the same team. They see their characters in seat order with everyone else. Avoid a pattern where experienced players always get the same team.',
    ],
  },
  godofug: {
    tip: 'The hat gives its wearer a double vote in return for speaking in one-syllable words.',
    run: [
      'Offer a single hat or visible substitute. Someone can decline. Tell the group how they can flag a slip.',
      'While the wearer follows the rule, count their vote twice. On a longer word, pass the hat to another willing player.',
    ],
    edge: [
      'Count syllables rather than letters. Let players call a slip in private conversation too.',
    ],
  },
  hindu: {
    tip: 'Turn each of the first four deaths into a new life as a Traveller. Keep the player’s team secret.',
    run: [
      'Before night one, explain the four returns and what happens if the Demon dies. Good wins on an early Demon death unless you announce the optional Minion takeover rule.',
      'As soon as a player dies, choose an available Traveller from the five recommended for this edition. You choose the character. The player keeps their current team, even if it changed during the game.',
      'Show the new role privately. An evil Traveller also learns who the Demon is. Take the phone back and announce their name, Traveller and ability. Never give away their previous character or team.',
      'By day, announce the return immediately. At night, wake the player privately straight away. Tell the whole group at dawn. Swap in a living Traveller token in the Town Square.',
    ],
    edge: [
      'They can usually nominate and vote again. Apply their new ability, including any voting restrictions. No dead vote is given while they’re alive. Use exile for Travellers. They don’t count toward evil winning with two left.',
      'A saved player, someone leaving and a Zombuul only appearing dead use no return. The app counts actual deaths in order, including a Traveller dying again. After four returns, deaths work normally.',
      'With Tor, privately reveal the character and team the player had at death. Assign their Traveller in secret. Finish one return before starting the next, even if one attack killed several players.',
      'A Sweetheart who comes back loses their ability, so nobody stays drunk from it. The Undertaker still learns the character that died by execution.',
      'If a Vigormortis kills a Minion who immediately returns as a Traveller, they lose their Minion ability and no longer poison a neighbour.',
      'With the optional rule, choose a living Minion to take over. Without one, good wins. If all five recommended Travellers are occupied, the app offers other unused Travellers.',
    ],
  },
  knaves: {
    tip: 'Two Storytellers share the game. One gives true character information and the other lies.',
    run: [
      'Choose your partner under Fabled & Loric in Characters and agree in private who lies. Announce both names and explain the choice. Keep your jobs secret.',
      'At each ability clue, even a daytime visit, have the player point to one of you. Tap that name privately. Only that Storyteller gives the answer. Use the same phone and show only the final clue.',
    ],
    edge: [
      'At dusk you can quietly agree to swap if players have worked you out. Tap the switch before starting that night. You can do this once or keep your jobs throughout.',
      'Both tell the truth about the game rules, public events and ordinary evil introductions, including Demon bluffs. A drunk or poisoned player can get either answer.',
      'A normal Savant visit gives one true and one false statement. A lying Storyteller can give two true statements or two false ones. If a clue needs a false grimoire or a separate private reveal, arrange it in person.',
    ],
  },
  pope: {
    tip: 'A repeated good character can be genuine. It can also make a convincing bluff.',
    run: [
      'Select a Townsfolk or Outsider in the bag and tap + to copy it. Each extra copy replaces a Townsfolk. You can repeat several different characters. Announce the Pope without naming any of the copies.',
      'Keep the copies separate in your records. Resolve each player’s own choices, information and reminders.',
    ],
    edge: [
      'For example, replace the Chef with a second Librarian. Wake each Librarian separately. Their clues can be different.',
      'The Demon can learn any mix of absent and repeated good characters as three different bluffs. Keep which are in play secret.',
    ],
  },
  stormcatcher: {
    tip: 'One publicly named good character has a special survival rule. Evil gets private information about them.',
    run: [
      'Under Fabled & Loric, name a Townsfolk or Outsider from the sheet. This does not put a token in the bag. Announce the name without confirming whether anyone drew it.',
      'On night one, wake each evil player alone, including evil Travellers. Show the named character and who has it, or that it is absent. Put each player to sleep before waking the next.',
    ],
    edge: [
      'The Stormcaught reminder follows the actual character, including every Pope copy. A Drunk who thinks they are that character is not protected. A poisoned holder still is.',
      'Execution can kill them. Other abilities that prevent execution deaths still work. If the Assassin attacks them, decide which rule takes priority and spend the Assassin’s ability either way.',
      'If the character changes hands later, move protection with it. The app gives evil the information once, on night one.',
    ],
  },
  tor: {
    tip: 'Players work out their roles and teams from what happens to them.',
    run: [
      'Keep the phone and check the private assignments in the grimoire. Nobody draws a token. Skip the Minion and Demon introductions and bluffs. Ask for choices without explaining what they do.',
      'If someone dies by day, take them aside and hold to show their character and team. At night, wake each victim alone for the Tor reveal. Put one back to sleep before waking the next.',
    ],
    edge: [
      'The Drunk learns they were the Drunk. Poison never changes this reveal. A player who survives execution or merely appears dead learns nothing.',
      'For twins, wake each player alone to see the other player’s token. Never show the shared card. With Hindu, reveal the old identity privately before assigning the secret Traveller.',
      'Keep new characters and teams secret if they change. Give clues about other players normally. For example, show the Washerwoman a token and two names without naming the Washerwoman.',
    ],
  },
  ventriloquist: {
    tip: 'A fresh character claim during a nomination might let the nominee survive.',
    run: [
      'Listen to earlier claims. While the person is nominated, judge whether they seriously try to sell a different character.',
      'If they are executed that day, you may let them live. Announce the execution and the outcome normally.',
    ],
    edge: [
      'A first-ever claim isn’t a change. A convincing new claim gives you a choice. Never save the Demon if that would hand evil the win. Keep the reason for survival secret.',
    ],
  },
  zenomancer: {
    tip: 'Give one or more players personal challenges that earn reliable information.',
    run: [
      'At dusk, when everyone has closed their eyes, tap Give a private goal. Pick a player on the circle and write a short, achievable challenge. Wake them alone, show the note and put them back to sleep.',
      'You can also take someone aside by day. Open the private grimoire and tap their seat. Give different players goals at different times. One to three challenges across the game is a useful starting point.',
      'You decide when they succeed. Tap Goal achieved and privately show or tell them one true fact about the game. A player who never manages it learns nothing.',
    ],
    edge: [
      'Dead players and Travellers can have goals. A goal can involve the game or something playful outside it. Players can bluff about having one or completing it.',
      'The reward comes from the Zenomancer. Give a true clue even if the player is drunk or poisoned. Keep the challenge fun and voluntary.',
    ],
  },
};
