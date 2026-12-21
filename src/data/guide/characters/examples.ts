/** Worked examples are only shown on the full guide page. All names are fictional. */
export const EXAMPLES: Readonly<Record<string, { situation: string; ruling: string }>> = {
  washerwoman: {
    situation: 'You want to show the real Monk beside a Drunk who thinks they are the Mayor.',
    ruling:
      'Show the Monk token and indicate both players. The real Monk makes the clue true. The Drunk can be the other half without counting as the Mayor.',
  },
  librarian: {
    situation: 'Nobody is an Outsider and nobody registers as one. Who do you point to?',
    ruling:
      'Show zero on the first night. There is no second player to choose and no Outsider token to show.',
  },
  investigator: {
    situation:
      'You decide the Recluse registers as the Poisoner for this reading. The real Minion is the Baron.',
    ruling:
      'Point to the Recluse and one other player and show Poisoner. Record that decision for this clue. The Baron stays the Baron.',
  },
  chef: {
    situation:
      'An Imp and two Minions sit in seats ten, one and two of a ten-player circle. Everyone else registers good.',
    ruling:
      'Show two. Seat ten touches one and one touches two. Ten and two have a player between them.',
  },
  empath: {
    situation:
      'The Empath’s neighbours both register good. One dies tonight and the next living player on that side is the Imp.',
    ruling:
      'If the death happened before the Empath wakes, show one. Count past the dead seat even though the town hasn’t heard the death yet.',
  },
  fortuneteller: {
    situation:
      'The Fortune Teller picks the marked red herring and a good Monk. Neither is a Demon.',
    ruling:
      'Give a yes to the healthy Fortune Teller. The red herring alone is enough. Keep the mark for later nights.',
  },
  undertaker: {
    situation:
      'The town executes a player who thought they were the Chef. They die and their actual token is the Drunk.',
    ruling:
      'Show Drunk that night. The Undertaker learns the executed character, regardless of the token that player saw at setup.',
  },
  monk: {
    situation: 'The Monk protects the Mayor. The Imp attacks that Mayor the same night.',
    ruling:
      'Apply the Monk’s protection to the attack. The Mayor lives and there is no need to choose a replacement death.',
  },
  ravenkeeper: {
    situation: 'The Imp kills the Ravenkeeper, who then points to the Spy.',
    ruling:
      'Resolve the Spy’s registration for this check. You may show the Spy or an allowed good character. Keep the choice private.',
  },
  virgin: {
    situation:
      'A sober Chef nominates the Virgin for the first time after already using their own information.',
    ruling:
      'The Chef is still a Townsfolk. Execute them immediately and finish nominations without taking a vote on the Virgin.',
  },
  slayer: {
    situation: 'A player publicly shoots the Recluse while the real Demon watches.',
    ruling:
      'Decide whether the Recluse registers as a Demon to the shot. If you allow the death, announce it and continue because the actual Demon lives.',
  },
  soldier: {
    situation: 'The Poisoner picks the Soldier and then the Imp attacks the Soldier that night.',
    ruling:
      'With the poison active, the Soldier has no working protection. Resolve the death and keep the reason out of the dawn announcement.',
  },
  mayor: {
    situation:
      'Three players live, including a healthy Mayor. There are nominations, but the final count is tied and nobody is executed.',
    ruling:
      'With no competing win condition, award good the win at day’s end. Nominations alone do not prevent it.',
  },
  butler: {
    situation:
      'The Butler’s master raises their hand first and is counted. The master lowers their hand before the count reaches the Butler.',
    ruling:
      'The master’s vote already counted, so the Butler can still vote. Watch the order in which you count the hands.',
  },
  drunk: {
    situation: 'The Drunk believes they are the Monk and chooses someone the Imp attacks.',
    ruling:
      'Take the private choice normally. It cannot stop the attack, so resolve the death unless another protection applies.',
  },
  recluse: {
    situation: 'The Chef counted the Recluse as evil last night. Today the Slayer shoots them.',
    ruling:
      'Make a fresh registration decision. You may count them as good for the shot while leaving the Chef’s information as given.',
  },
  saint: {
    situation: 'A Gunslinger shoots the Saint after the first tally.',
    ruling:
      'Announce the death and continue the day. The Saint’s loss requires death by execution.',
  },
  poisoner: {
    situation:
      'The Poisoner chooses the Chef before the first-night count. The true number is two.',
    ruling:
      'You can show a plausible one or even the true two. Keep the real count available for your own reference. The Chef learns nothing about the poison.',
  },
  spy: {
    situation: 'The Spy nominates a fresh Virgin and you let the Spy register as a Townsfolk.',
    ruling:
      'Execute the Spy immediately. For an Undertaker reading later, decide the Spy’s registration for that new interaction separately.',
  },
  scarletwoman: {
    situation:
      'Exactly five players are alive before the Imp dies by execution. The Scarlet Woman is alive and healthy.',
    ruling:
      'Count the Imp in the five. Turn the Scarlet Woman into the Imp and continue play. Tell the new Demon privately that night.',
  },
  baron: {
    situation: 'Seven players normally have no Outsiders. You put the Baron in the bag.',
    ruling:
      'Swap two Townsfolk for two Outsiders. Keep one Minion and one Demon. Killing the Baron later does not change the deal.',
  },
  imp: {
    situation: 'Four players live. The Imp attacks themself with a living Poisoner still in play.',
    ruling:
      'If the Imp dies to that attack, turn the Poisoner into the Imp. The special transfer works below the Scarlet Woman’s five-player threshold.',
  },
  grandmother: {
    situation:
      'The Demon kills the Grandmother’s marked grandchild. Another player dies the same night from a bad gamble.',
    ruling:
      'Resolve the Grandmother’s death because the Demon killed the grandchild. If the grandchild had died from the gamble alone, the link would not trigger.',
  },
  sailor: {
    situation:
      'The Sailor chooses a Townsfolk and you make the Sailor drunk until dusk. Town executes the Sailor during that day.',
    ruling:
      'The Sailor can die while drunk. Announce the outcome without telling the group which of the two was drunk.',
  },
  chambermaid: {
    situation:
      'One chosen living player woke to use their own ability. The other woke only to learn that their character changed.',
    ruling:
      'Show one. A wake caused solely by somebody else’s ability does not count for the Chambermaid.',
  },
  exorcist: {
    situation: 'The Exorcist picks the Po on the night the Po planned three attacks.',
    ruling:
      'Privately identify the Exorcist to the Po. Skip the Po’s normal wake and attacks this night. Other sources of death still work.',
  },
  innkeeper: {
    situation:
      'The Innkeeper picks the Gambler and Fool. You make the Gambler drunk. The Demon targets the Gambler.',
    ruling:
      'The Innkeeper still protects both picks. The attack fails and the drunk Gambler cannot die from their own incorrect guess either.',
  },
  gambler: {
    situation:
      'The Gambler correctly guesses that a good player is the Moonchild, then dies to a Demon attack.',
    ruling:
      'Resolve the Demon kill normally. The town sees a dead Gambler at dawn, but that death alone says nothing about whether the guess was correct.',
  },
  gossip: {
    situation:
      'The Gossip publicly says that both living neighbours are good. They are, but one dies during the night.',
    ruling:
      'Use the position when the statement was made. If the ability works, resolve the Gossip death even though the neighbourhood has since changed.',
  },
  courtier: {
    situation: 'On night two the Courtier names the Shabaloth. The Shabaloth is in play.',
    ruling:
      'Keep it drunk for nights two, three and four and their following days. Remove the effect at dusk before night five if nothing ended it earlier.',
  },
  professor: {
    situation: 'The Professor tries to resurrect a dead Goon who is currently good.',
    ruling:
      'The Goon is an Outsider. The attempt is spent and there is no resurrection. A good alignment alone is insufficient.',
  },
  minstrel: {
    situation: 'Town executes the Assassin, who dies. That night the Po chooses a victim.',
    ruling:
      'The Minstrel makes the other players drunk. Take the Po’s choice but cause no death from it. Keep the drunkenness through the following day until dusk.',
  },
  tealady: {
    situation:
      'The Tea Lady has two good living neighbours. A dead Minion sits between her and one of them.',
    ruling:
      'Skip the dead seat. Both living neighbours qualify for protection. Recheck immediately if the Minion returns to life.',
  },
  pacifist: {
    situation: 'The town executes a good Gambler while a working Pacifist is alive.',
    ruling:
      'You can let the Gambler survive if that helps the game. Announce the execution and survival without naming the Pacifist. The day still ends.',
  },
  fool: {
    situation:
      'A healthy Fool is attacked at night with their protection unused. Town executes them the next day.',
    ruling:
      'Mark the first survival at night. With that safety spent and no other protection, the Fool dies at execution.',
  },
  goon: {
    situation:
      'The good Sailor picks the Goon first. Later that night an evil Demon also chooses the Goon.',
    ruling:
      'The Sailor is drunk and the Goon is good. The Demon is the second chooser, so the Goon cannot use the same trick again that night.',
  },
  lunatic: {
    situation: 'The Lunatic chooses Jo. The actual Demon prefers to attack Sam.',
    ruling:
      'Privately give the Demon the Lunatic’s choice. Resolve only the real attack on Sam. Leave the Lunatic to explain the unexpected death.',
  },
  tinker: {
    situation:
      'The town is about to vote when you consider killing the Tinker to break a stalemate.',
    ruling:
      'Check whether the extra death would finish the game or prevent a fair decision. You can leave the Tinker alive. If you act, announce the death and reassess the living count.',
  },
  moonchild: {
    situation:
      'The Moonchild learns of their death at dawn and publicly picks a living good neighbour.',
    ruling:
      'Record the pending death for tonight. Let the day run normally and resolve the choice at night, checking protection then.',
  },
  godfather: {
    situation:
      'A good Outsider dies by execution during the day. The Godfather is still active that night.',
    ruling:
      'Offer the Godfather a kill in addition to any Demon attack. The morning announcement gives no hint which player caused which death.',
  },
  devilsadvocate: {
    situation:
      'The Devil’s Advocate protected the Demon last night and town executes the Demon today.',
    ruling:
      'Announce that the Demon’s player was executed and survived. The execution still used the day. The same target cannot be protected on consecutive nights.',
  },
  assassin: {
    situation: 'The Assassin chooses a healthy Fool who still has their first survival.',
    ruling:
      'Spend the single attack and kill the Fool. The Assassin can overcome this protection. Do not use that as a precedent for ordinary Demon attacks.',
  },
  mastermind: {
    situation:
      'The last Demon dies by execution while the Mastermind is active. Nobody is executed the following day.',
    ruling:
      'Keep the game going for the extra day. When it ends without execution, announce a good win. Killing a good player by another means would not count as an execution.',
  },
  zombuul: {
    situation:
      'The Zombuul has already appeared to die. Someone died today and the town expects a night attack.',
    ruling:
      'Skip the Zombuul attack tonight. Keep them publicly dead but privately alive until they really die.',
  },
  pukka: {
    situation: 'The Pukka poisons Ann on night one, then picks Bo on night two.',
    ruling:
      'Apply the fresh poison to Bo, resolve Ann’s delayed death and clear Ann’s poison. The latest target normally faces death on the following night.',
  },
  shabaloth: {
    situation: 'Both of last night’s targets died. Tonight you want to bring one back.',
    ruling:
      'Choose one eligible victim to regurgitate, restore them and resolve tonight’s attacks in order. Announce the return at dawn without identifying its source.',
  },
  po: {
    situation:
      'The Po picked one player last night but protection prevented the death. Tonight the Po wants three attacks.',
    ruling:
      'A failed attack still involved choosing a player. Offer the ordinary choice between one attack and deliberately passing to charge.',
  },
  clockmaker: {
    situation:
      'The Demon sits in seat one. In a nine-seat circle the nearest Minion is in seat eight.',
    ruling:
      'Show two. Count the steps through seat nine to seat eight. The seat between them is not the number you show.',
  },
  dreamer: {
    situation: 'The Dreamer picks a healthy Savant, who registers normally.',
    ruling:
      'Show the Savant and an evil possibility such as the Witch. Mix up the order so the position of the real token gives nothing away.',
  },
  snakecharmer: {
    situation: 'The Snake Charmer points to the functioning Demon and nobody interferes.',
    ruling:
      'Exchange their characters and teams. Privately tell both players. The former Demon is now a poisoned Snake Charmer who still remembers the old evil team.',
  },
  mathematician: {
    situation:
      'An Empath gets the wrong number from poisoning. A different poisoned player gets exactly the right information and suffers no other change.',
    ruling:
      'Count one for these two interactions. Track actual malfunctions caused by another character, rather than counting every impairment marker.',
  },
  flowergirl: {
    situation: 'The Demon stayed silent all day but raised a hand on a failed execution vote.',
    ruling:
      'Give a yes that night. The Flowergirl checks participation in the vote, regardless of how many other hands went up or who was executed.',
  },
  towncrier: {
    situation:
      'A Minion calls for a Traveller’s exile and votes on several ordinary nominations. Only Townsfolk nominated for execution.',
    ruling:
      'Give a no. Calling for exile and raising a hand are different from making a nomination for execution.',
  },
  oracle: {
    situation:
      'A dead Minion and two dead good players are in the circle. The living Demon voted on every nomination.',
    ruling:
      'Show one. Count dead players registering evil. The Demon’s voting record belongs to a different question.',
  },
  savant: {
    situation:
      'Yesterday two Minions were alive. Only one remains alive today and the Savant visits you this afternoon.',
    ruling:
      'In a normal game you might say “Two Minions lived yesterday” and “Two Minions live now.” Give both statements together and leave the Savant to separate them.',
  },
  seamstress: {
    situation: 'The Seamstress picks a good Traveller and a good Outsider.',
    ruling:
      'Give a yes. You are comparing their alignments, regardless of the different kinds of characters. Mark the single use.',
  },
  philosopher: {
    situation: 'The Philosopher gains the Dreamer ability while the original Dreamer is alive.',
    ruling:
      'Run the borrowed ability for the Philosopher. Mark the original Dreamer drunk and keep taking their choices convincingly.',
  },
  artist: {
    situation:
      'A sober Artist asks privately whether at least one of three named players is currently evil. One is the Demon.',
    ruling:
      'With normal registration and no Vortox, answer yes. Stop there. Naming the Demon would give more than the question asked for.',
  },
  juggler: {
    situation:
      'The Juggler names three different characters for one player and guesses two more players once each.',
    ruling:
      'Record five guesses. With ordinary registration, at most one of the first three is right. Add the correct guesses and show the total tonight.',
  },
  sage: {
    situation: 'The Demon kills the Sage tonight. You want a convincing second candidate.',
    ruling:
      'Wake the Sage and point to the Demon and one other plausible player. Keep the order neutral. The pair is the entire clue.',
  },
  mutant: {
    situation: 'A player says “I can’t tell you which Outsider I am” then refuses to name a role.',
    ruling:
      'That can still be a genuine attempt to convince the group they are an Outsider. You can execute a functioning Mutant for it without waiting for a specific claim.',
  },
  sweetheart: {
    situation: 'The Sweetheart dies before the Oracle wakes. You pick the Oracle to become drunk.',
    ruling:
      'Apply drunkenness immediately and take it into account for tonight’s Oracle count. Keep the choice in place beyond this night.',
  },
  barber: {
    situation:
      'The Barber dies by execution and the Demon wants to swap a living Townsfolk and Minion.',
    ruling:
      'Swap their characters privately. Each keeps their alignment, so you can end up with a good Minion and an evil Townsfolk.',
  },
  klutz: {
    situation:
      'At dawn the Klutz learns they died. They want to choose another player who also died overnight.',
    ruling:
      'Finish announcing the deaths first. Ask for a living choice in public. If that choice registers evil and the Klutz ability works, resolve the loss.',
  },
  eviltwin: {
    situation: 'Town kills the Demon but the Evil Twin and good twin both live.',
    ruling:
      'Keep playing. Good cannot win yet. If town removes the Evil Twin while the good twin survives and no other effect intervenes, check the good victory again.',
  },
  witch: {
    situation:
      'The cursed player nominates with five alive. Their target has a strong defence prepared.',
    ruling:
      'Resolve the nominator’s death immediately. The nomination still stands. Give the target their defence and run the vote.',
  },
  cerenovus: {
    situation:
      'The chosen player must claim Savant. They confidently offer a pair of statements and the town doubts them.',
    ruling:
      'Believability is about the effort they made. A sceptical audience alone is no reason to execute them.',
  },
  pithag: {
    situation: 'The Pit-Hag tries to turn the Oracle into the Dreamer, who is already in play.',
    ruling:
      'Leave the Oracle unchanged. Avoid telling the Pit-Hag why nothing happened. An unsuccessful choice can itself be useful information.',
  },
  fanggu: {
    situation: 'The Fang Gu first attacks an unprotected Outsider and the jump has not been used.',
    ruling:
      'Kill the old Fang Gu instead. Privately tell the Outsider they are now the evil Fang Gu. Mark the one jump so a later Outsider attack cannot repeat it.',
  },
  vigormortis: {
    situation:
      'The Vigormortis kills its own Witch. The Witch has a Townsfolk neighbour on each side.',
    ruling:
      'Mark the Witch dead but keep their curse ability active. Pick one eligible Townsfolk neighbour to poison and remember which dead Minion caused it.',
  },
  nodashii: {
    situation: 'Clockwise from the Demon sit an Outsider, a dead Townsfolk and a living Dreamer.',
    ruling:
      'The dead Townsfolk takes the poison on that side. Skip the Outsider, then stop at the first Townsfolk even though they are dead.',
  },
  vortox: {
    situation:
      'Nobody wants to kill a living player. Town nominates and executes someone already dead.',
    ruling:
      'The execution satisfies the Vortox condition even though no new death occurs. Record it before dusk. An exile alone would not suffice.',
  },
  scapegoat: {
    situation: 'A good Saint is about to be executed and a good Scapegoat is still active.',
    ruling:
      'You may execute the Scapegoat instead. If you do, the Saint survives and their loss condition does not trigger. Announce the actual execution.',
  },
  gunslinger: {
    situation:
      'The first vote falls short. One player voted and then withdrew their hand after it was counted.',
    ruling:
      'That voter can still be chosen. Resolve a shot immediately after the tally, before opening the next nomination.',
  },
  beggar: {
    situation: 'A dead player gives up their unused vote to the Beggar, who then abstains.',
    ruling:
      'Mark the donor’s token spent and tell the Beggar the donor’s alignment privately. The Beggar keeps the donated token until they use it or lose it.',
  },
  bureaucrat: {
    situation:
      'A chosen player raises their hand with two ordinary voters. Nobody modifies any of the other votes.',
    ruling:
      'Count five votes from three hands. The extra weight belongs to this player’s vote for the day, so check later nominations too.',
  },
  thief: {
    situation:
      'The Thief and Bureaucrat both choose the same voter. Four other ordinary voters raise their hands too.',
    ruling:
      'Count four minus three, for a total of one. The Thief reverses the chosen voter’s whole weight.',
  },
  apprentice: {
    situation: 'A good Apprentice joins mid-game and gains the Chef ability.',
    ruling:
      'Privately show the Chef token, then give the pair count at the appropriate step of their first night. Announce only their Traveller character to the table.',
  },
  matron: {
    situation:
      'The Matron swaps Ann with Bo, then Bo with Cy. The original seating order was Ann, Bo, Cy.',
    ruling:
      'Preview Bo, Ann, Cy after the first exchange and Cy, Ann, Bo after the second. Confirm the complete turn, then recheck any neighbour abilities.',
  },
  judge: {
    situation:
      'An earlier nominee leads with five. The latest nominee reaches six and the Judge blocks that execution.',
    ruling:
      'Record the Judge’s use against the latest nomination. The previous five-vote leader can return to the block. The Judge has spent the ability.',
  },
  bishop: {
    situation: 'The Bishop is good. Your first nominee is a good player and receives no votes.',
    ruling:
      'Before closing nominations, nominate at least one evil player. A failed vote on that evil player still fulfils the requirement. Keep the Bishop’s team private.',
  },
  voudon: {
    situation:
      'Seven players live. The Voudon abstains and a dead player with a spent token casts the only vote.',
    ruling:
      'Count that hand. One vote can put the nominee in the lead. The same dead player can vote again on another nomination.',
  },
  barista: {
    situation: 'You give a functioning Dreamer the double use tonight.',
    ruling:
      'Wake them for one choice and result. Put them to sleep, then wake them for a separate second choice and result. Tell them why their ability works twice.',
  },
  harlot: {
    situation: 'The Harlot picks the living Demon, who refuses the visit.',
    ruling:
      'Give no character information to the Harlot. Neither player dies from this visit and the Demon need not learn who made the offer.',
  },
  butcher: {
    situation: 'The first execution is a Fool who survives. The Butcher wants another nomination.',
    ruling:
      'Offer the extra nomination now. Count the new vote independently. Survival did not cancel the first execution.',
  },
  bonecollector: {
    situation: 'The Bone Collector chooses a dead Slayer who already fired earlier in the game.',
    ruling:
      'Give the dead Slayer another opportunity to shoot before dusk while the restored ability lasts. The Slayer remains dead for other purposes.',
  },
  deviant: {
    situation:
      'Enough people support exile. Earlier the Deviant made the whole group laugh with an improvised song.',
    ruling:
      'If you judge them funny today, announce that they survive. The group has already used today’s exile call against them.',
  },
  cacklejack: {
    situation:
      'The Cacklejack privately picks Sam during discussion. At night you want someone to become the Chef.',
    ruling:
      'Mark Sam as exempt and choose someone else eligible for the change. Show the new Chef their token privately, then give their starting information.',
  },
  gangster: {
    situation:
      'A dead player sits beside the Gangster. The next living neighbour agrees to kill the player on the opposite side.',
    ruling:
      'Use the nearest living players, skipping the dead seat. Resolve the agreed target’s death and mark the attempt spent even if protection saves them.',
  },
  gnome: {
    situation:
      'The Gnome’s announced amigo is nominated. The Gnome says nothing until the vote is underway.',
    ruling:
      'Continue the vote. The opportunity for that nomination has passed. Avoid reminding the Gnome in front of the group.',
  },
  angel: {
    situation:
      'A veteran pushes through the execution of a protected newcomer. Someone else formally nominated them.',
    ruling:
      'Decide who was most responsible. You might tell the veteran they must sit out the next vote and set a private reminder. Keep it brief and clear. The formal nominator need not be your choice.',
  },
  deusexfiasco: {
    situation: 'You accidentally show a healthy Empath two fingers when the correct count is one.',
    ruling:
      'Wake them again and privately correct the number. At dawn say “I made a mistake and corrected it.” Leave the role and old answer out of the announcement. The accidental slip fulfils the requirement.',
  },
  djinn: {
    situation:
      'A mixed sheet lists both the Recluse and the Sage. Neither is in the bag. What do you announce?',
    ruling:
      'Tell everyone “For the Sage’s clue, I may count the Recluse as the Demon.” Say this every game on that sheet. The announcement tells the group what could happen and keeps the actual deal secret.',
  },
  buddhist: {
    situation:
      'You have eight minutes and two veterans. One asks to whisper to a neighbour after a minute.',
    ruling:
      'Ask them to listen for one more minute. Then open discussion to everyone for the remaining six.',
  },
  doomsayer: {
    situation:
      'Five people live. Ziggy is good and publicly calls for doom, pointing at the suspected Demon.',
    ruling:
      'The choice is yours. You choose Josh, another good player. Announce that Josh dies. Ziggy has spent the call. With four still alive, someone else can call today.',
  },
  duchess: {
    situation:
      'Four volunteer. One withdraws, leaving a poisoned Empath, a Soldier and the Imp. Then the Soldier is executed.',
    ruling:
      'Wake all three separately. Only the Imp is evil. You could show the Empath and Imp one each and the dead Soldier two. The poison affects the Empath’s own information.',
  },
  ferryman: {
    situation: 'Three dead players spent their votes and two saved them.',
    ruling:
      'Restore the three spent votes. All five now have one vote available for the final day.',
  },
  fibbin: {
    situation: 'A sober Empath would learn zero on two consecutive nights.',
    ruling:
      'Use the Fibbin to give a one the first time. With no other changes, give a zero the second time. Let the players puzzle over the change.',
  },
  fiddler: {
    situation:
      'Ten people are playing. Six hands go up for the first contestant and seven for the second.',
    ruling:
      'If you allow votes for both, enter 6 and 7. The second player’s team wins. The same hand in both counts makes no difference to the margin.',
  },
  hellslibrarian: {
    situation: 'Two friends keep debating over the vote count after you call for silence.',
    ruling:
      'Pause and make sure both heard you. One stops, so leave it there. For the other, you could choose Skip one vote, tell them privately, then dismiss the reminder after that vote.',
  },
  revolutionary: {
    situation:
      'The partners are both good. The Empath sits beside one of them and another good player.',
    ruling:
      'You could make that partner register evil for this reading and show one. The partners are still good. Mark the false registration as used.',
  },
  sentinel: {
    situation: 'Eight players normally have one Outsider on this sheet.',
    ruling:
      'Zero, one or two Outsiders can work. If you include two, remove one Townsfolk to make room.',
  },
  spiritofivory: {
    situation:
      'Eight players on a mixed script. The Fang Gu jumps to a good Outsider. The next night, a Minion is first to pick the good Goon.',
    ruling:
      'The dead Fang Gu, the new Fang Gu and the Minion make three evil players. The Goon stays good. The Minion still gets drunk until dusk.',
  },
  toymaker: {
    situation:
      'The Demon attacks the Soldier, and nobody dies. Three players survive to the next night.',
    ruling:
      'The Soldier stopped the kill. The Demon still owes a pass, so don’t allow a potentially game-ending attack that night.',
  },
  bigwig: {
    situation: 'A dead player defends the nominee vigorously. The town votes to execute anyway.',
    ruling:
      'Keep the result of the vote. The speaker fulfilled the obligation by making a convincing effort.',
  },
  bootlegger: {
    situation: 'You want nominations to include a guaranteed thirty-second defence.',
    ruling:
      'Announce this as a house rule and explain when the clock starts. Give every nominee the same window. Handle the timing yourself.',
  },
  gardener: {
    situation: 'A first-time player wants to receive straightforward information.',
    ruling:
      'You can seat them as the Chef and arrange an interesting evil pair. Present the Chef’s result normally, without explaining why you picked them.',
  },
  godofug: {
    situation: 'The wearer says “I think Jo is the Imp” and later says “maybe”.',
    ruling:
      'The first sentence is fine. The two syllables in “maybe” cost them the hat. Check who wears it when counting the next vote.',
  },
  hindu: {
    situation: 'Three players have died. The Shabaloth kills two more in order.',
    ruling:
      'The first victim fills the fourth place and becomes a Traveller. The next stays dead. Announce both results without disclosing the Traveller’s team.',
  },
  knaves: {
    situation: 'A sober Empath has one evil neighbour and chooses the lying Storyteller.',
    ruling:
      'Give zero or two. If the player later asks how neighbours are counted, either Storyteller explains the real rule.',
  },
  pope: {
    situation: 'Two players draw the Empath and a third claims it.',
    ruling:
      'Run both real Empaths from their own seats. They can receive different numbers, and a third claim might still be a bluff.',
  },
  stormcatcher: {
    situation: 'You name the Empath, who is absent from the bag.',
    ruling:
      'Tell evil privately the Empath is out of play. Good still has to decide whether to trust an Empath claim.',
  },
  tor: {
    situation: 'A living player needs to pick two people for the Fortune Teller ability.',
    ruling:
      'Indicate two choices without naming the role. Give the usual yes or no signal. Let the player work out what they have been doing.',
  },
  ventriloquist: {
    situation:
      'Someone who claimed Soldier now argues they are the Monk and describes their protections.',
    ruling:
      'If the pitch is convincing, you may spare them at execution. The execution still happened and the town can debate the cause.',
  },
  zenomancer: {
    situation: 'You ask someone to get three players to publicly agree on a single nomination.',
    ruling:
      'When that happens, reward them with a true clue such as “At least one of those three is good” if that is true. The clue can help without solving the game.',
  },
  steward: {
    situation: 'The Steward learns Jo, a good Outsider. Jo later becomes evil.',
    ruling:
      'The original information was right. Leave it alone. Knowing someone started good tells the Steward nothing about their character type.',
  },
  knight: {
    situation:
      'The Knight sees the Scarlet Woman and a Soldier. The Imp is executed with six alive.',
    ruling:
      'If the Scarlet Woman takes over, a player correctly shown to the Knight can now be the Demon. Give no second signal.',
  },
  noble: {
    situation: 'You pick a good Monk, an evil Townsfolk and a good Outsider.',
    ruling:
      'Show all three. The evil Townsfolk supplies the one evil alignment even though the trio contains no Minion or Demon.',
  },
  shugenja: {
    situation: 'The nearest evil seats are two steps clockwise and four steps anticlockwise.',
    ruling:
      'Signal clockwise. If both were two seats away you could give either answer, without adding a signal for a tie.',
  },
  pixie: {
    situation:
      'The Pixie sees Monk, spends the day claiming to have protected people, and the Monk dies.',
    ruling:
      'If the claim was convincing, give the Pixie the Monk ability. Wake them for a protection at the next applicable Monk step.',
  },
  bountyhunter: {
    situation: 'The Bounty Hunter knows the Poisoner. An unrelated evil Townsfolk dies.',
    ruling: 'Keep the lead on the Poisoner. Only their death triggers another lead.',
  },
  highpriestess: {
    situation: 'The High Priestess has ignored a player who quietly contradicted a popular bluff.',
    ruling:
      'Point to that witness tonight. Let their conversation reveal why you thought it mattered.',
  },
  balloonist: {
    situation: 'The first two clues were a Townsfolk and an Outsider.',
    ruling:
      'A different Townsfolk works for the third clue. Both transitions change type even though every player shown could be good.',
  },
  general: {
    situation:
      'Good has a numerical majority but almost everyone trusts the Demon and plans to execute the same good player.',
    ruling: 'You might signal evil. If the bluff unravels tomorrow, reassess from scratch.',
  },
  preacher: {
    situation: 'The Preacher chose the Poisoner yesterday and the Witch tonight.',
    ruling:
      'Keep both abilities off. If the Preacher dies, both surviving Minions can act again when their turns come.',
  },
  villageidiot: {
    situation:
      'Two Village Idiots both pick the evil Witch. One is drunk and one is sober and healthy.',
    ruling:
      'Show evil to the healthy investigator. The drunk one can hear either alignment, so agreement does not prove both were sober.',
  },
  king: {
    situation: 'Four players live and four are dead, including the Monk.',
    ruling:
      'The King qualifies now. Show a living character such as the Chef if present. The dead Monk is unavailable.',
  },
  cultleader: {
    situation: 'Both living neighbours are now evil. The Cult Leader forms a cult the next day.',
    ruling:
      'After changing them to evil overnight, check every good player’s response. Unanimous good support now hands evil the victory.',
  },
  acrobat: {
    situation: 'The Acrobat picks a sober player who is poisoned later that night.',
    ruling:
      'Resolve the Acrobat’s death when the poisoning takes effect. It was still the night of that choice.',
  },
  lycanthrope: {
    situation: 'The Lycanthrope targets the healthy Fool who still has their first survival.',
    ruling:
      'Use the Fool’s protection. Nobody died to the Lycanthrope, so the Demon can still kill.',
  },
  alsaahir: {
    situation: 'Someone correctly names both evil players but swaps the Demon and Minion labels.',
    ruling:
      'Continue the game. Avoid saying how close they were. The categories must be right as well as the people.',
  },
  engineer: {
    situation:
      'There are two Minions. The Engineer asks for a Witch and Poisoner, and a Witch is already there.',
    ruling:
      'Keep the Witch where they are. Change the other Minion into a Poisoner and inform them privately.',
  },
  nightwatchman: {
    situation: 'The Nightwatchman picks the Demon, believing them good.',
    ruling:
      'The Demon still gets the reveal. Leave the Nightwatchman unaware of the recipient’s role or alignment.',
  },
  huntsman: {
    situation: 'The Huntsman picks the living Damsel and there is no Empath in play.',
    ruling:
      'You could make them the Empath. Tell them directly before giving any information for their new role.',
  },
  fisherman: {
    situation:
      'A quiet good player can disprove the strongest evil claim but has spoken to nobody.',
    ruling:
      'You might advise the Fisherman to compare stories with that player before nominations. The clue gives them a useful next move.',
  },
  princess: {
    situation:
      'The Princess gets a nominee executed and the Assassin uses their ability that night.',
    ruling:
      'Stop the Demon’s kill. Resolve the Assassin separately. A death at dawn does not disprove the Princess.',
  },
  alchemist: {
    situation: 'The Alchemist has the Witch ability and chooses a neighbour.',
    ruling:
      'Run the curse normally. A Town Crier checking for Minion nominations does not count the Alchemist merely for having that power.',
  },
  cannibal: {
    situation: 'An Empath dies by execution. The next day the Fool survives execution.',
    ruling:
      'Continue running the Empath ability. The Fool did not die, so there is no new ability to take.',
  },
  amnesiac: {
    situation:
      'You designed a nightly count of dead good neighbours. The player guesses it counts all dead neighbours.',
    ruling:
      'Tell them the guess is close. The location and timing are right. Leave the remaining distinction for them to find.',
  },
  farmer: {
    situation: 'The Demon kills the Farmer and you choose the living Chef as the replacement.',
    ruling:
      'Tell the Chef they are now the Farmer. The Chef’s old information remains something they learned, but their current character has changed.',
  },
  choirboy: {
    situation:
      'The King dies on a night when both the Assassin and Demon attacked different players.',
    ruling:
      'Look at who actually killed the King. If it was the Assassin, leave the Choirboy asleep.',
  },
  banshee: {
    situation: 'The revealed Banshee already nominated someone and voted on two candidates.',
    ruling:
      'They can still make their second nomination and vote on it. Earlier nominations did not spend a ghost token.',
  },
  magician: {
    situation: 'There is one Minion and one Demon in a seven-player game.',
    ruling:
      'The Demon sees two apparent Minions. The Minion sees two possible Demons. The extra person on both lists is the Magician.',
  },
  poppygrower: {
    situation: 'Town executes the healthy Poppy Grower on day two.',
    ruling:
      'Keep everyone’s identity private during the day. At night introduce the Demon and Minions to each other.',
  },
  atheist: {
    situation: 'The dead Atheist persuades a living neighbour to nominate you. You are executed.',
    ruling:
      'Award good the win in an Atheist game. The neighbour could nominate even though the dead Atheist could not.',
  },
  hermit: {
    situation: 'The Butler and Saint are on the sheet but neither token was dealt.',
    ruling:
      'Wake the Hermit to choose a master. If the functioning Hermit later dies by execution, resolve the Saint loss too.',
  },
  ogre: {
    situation: 'A poisoned Ogre points to the evil Poisoner.',
    ruling:
      'Set the Ogre to evil without a thumbs-down signal. Waking up healthy later does not undo the choice.',
  },
  golem: {
    situation: 'The Golem nominates the healthy Demon, who stays alive.',
    ruling:
      'Continue to the defence and vote. Keep the missing death unexplained. That nomination still used the Golem’s chance.',
  },
  plaguedoctor: {
    situation: 'The Plague Doctor dies during the day and you pick the Poisoner ability.',
    ruling:
      'At night choose someone to poison and track that condition through the following day. No player needs to wake to make that choice.',
  },
  hatter: {
    situation: 'The Poisoner stays as they are while the Imp becomes a No Dashii.',
    ruling:
      'Keep the Poisoner’s character. Work out the new Demon’s two Townsfolk neighbours from the current seating and apply its poison.',
  },
  politician: {
    situation:
      'A good Politician fabricates a convincing lead, organises the deciding wrong execution and hands evil the game.',
    ruling:
      'If you judge them primarily responsible, change them to evil at the end. The other good players still lose.',
  },
  zealot: {
    situation:
      'Five live when nominations open. A shot reduces the count to four before the next vote.',
    ruling: 'Recheck the count. The living Zealot may now keep their hand down.',
  },
  damsel: {
    situation: 'A Minion publicly guesses wrong. Later another Minion names the real Damsel.',
    ruling: 'Continue play. The first real guess used the entire team’s opportunity.',
  },
  snitch: {
    situation: 'Two Minions cannot find time to chat with their Demon on day one.',
    ruling:
      'Each already has three bluff options. Sharing a bluff across sets can still lead to competing claims.',
  },
  heretic: {
    situation:
      'The Heretic died yesterday. Today town kills the last Demon and no successor is possible.',
    ruling: 'With the Heretic ability active, the ordinary good win becomes an evil win.',
  },
  puzzlemaster: {
    situation:
      'The marked Chef has been unreliable. The Puzzlemaster instead guesses a drunk Sailor.',
    ruling:
      'Give a false Demon lead. The Sailor’s separate drunkenness does not make this the correct guess.',
  },
  mezepheles: {
    situation:
      'The Mezepheles says the word to the Chef, who repeats it. Two more good players say it later.',
    ruling:
      'Mark the Chef. At night make the Chef evil without changing their character. Leave the other speakers alone.',
  },
  harpy: {
    situation:
      'The first player admits the pressure and spends the rest of the day defending the target.',
    ruling:
      'You may judge the condition broken. Choose an appropriate consequence without announcing which ability caused it.',
  },
  fearmonger: {
    situation:
      'The marked player is executed after a Townsfolk nominated them. The Fearmonger supplied the final vote.',
    ruling:
      'Resolve the ordinary execution. The Fearmonger needed to make the nomination themselves.',
  },
  psychopath: {
    situation: 'Both players show rock after the Psychopath is executed.',
    ruling:
      'Announce survival. There is no need for a tiebreaker since the Psychopath did not lose.',
  },
  wizard: {
    situation: 'The Wizard asks for every good player to be poisoned forever.',
    ruling:
      'You might offer one poisoned night for one Townsfolk instead. Agree a cost and leave a clue about the kind of interference. This is one possible bargain.',
  },
  widow: {
    situation: 'The Widow picks the Empath and you warn the Soldier.',
    ruling:
      'Run the Empath as poisoned while the effect lasts. Tell the Soldier only that a Widow is in play.',
  },
  xaan: {
    situation: 'You start with two Outsiders. One dies on day one.',
    ruling:
      'Poison the Townsfolk on night two and through day two. The original count still sets the schedule.',
  },
  marionette: {
    situation: 'The Marionette thinks they are the Monk and chooses the Demon’s intended victim.',
    ruling:
      'Take the Monk choice convincingly. It supplies no protection, so resolve the attack normally.',
  },
  wraith: {
    situation: 'The Wraith sees a good player wake and point to two people.',
    ruling:
      'Continue that player’s step in silence. The Wraith may draw conclusions from the gesture, but gets no confirmation from you.',
  },
  summoner: {
    situation: 'A Summoner chooses the good Chef to become the Imp on night three.',
    ruling:
      'Replace the Chef with the Imp, make them evil and inform them. They now act in the Demon’s place in the order.',
  },
  goblin: {
    situation: 'A player claimed Goblin yesterday and is nominated again today but stays silent.',
    ruling: 'Yesterday’s claim has expired. Today’s execution gets no Goblin victory from it.',
  },
  boomdandy: {
    situation: 'The final count is four fingers on each of two survivors and one on the third.',
    ruling: 'Nobody has a unique lead. End the day and proceed to the night if play continues.',
  },
  vizier: {
    situation: 'Only one hand went up for the nominee, but it belonged to a good player.',
    ruling:
      'If the Vizier calls for execution, execute immediately even though the total fell short.',
  },
  organgrinder: {
    situation: 'The first nominee receives six hands and the second receives five.',
    ruling:
      'Record both silently. Avoid announcing the lead or count. If nothing changes and six is sufficient, announce only the first player’s execution.',
  },
  boffin: {
    situation: 'You give the Demon the unused Empath ability.',
    ruling:
      'Wake the Demon at the Empath step and give the appropriate count. Keep the normal Demon attack separate.',
  },
  yaggababble: {
    situation:
      'The Demon says “That makes sense” twice publicly and once in a private conversation.',
    ruling:
      'You have up to two deaths to spend. One death may make a better puzzle than using both.',
  },
  lilmonsta: {
    situation:
      'The Minions pass the baby from the Witch to the Poisoner. Town executes the Witch the next day.',
    ruling:
      'The Witch no longer has the baby. That execution alone does not remove the Demon. The Poisoner is now the relevant player.',
  },
  ojo: {
    situation: 'The Ojo chooses an absent Monk and you choose the Chef to die.',
    ruling:
      'Announce the Chef’s death as usual. The Ojo gets no direct confirmation that the Monk was out of play.',
  },
  kazali: {
    situation: 'The Kazali makes the original Chef the Poisoner before the Chef step.',
    ruling:
      'Tell that player their new evil character. They act as Poisoner and receive no Chef number.',
  },
  legion: {
    situation: 'Six Legion players vote to execute a good player and nobody else votes.',
    ruling:
      'The execution fails. One good hand in that vote would have satisfied the extra condition, assuming an otherwise winning total.',
  },
  lordoftyphon: {
    situation: 'In an eight-seat game you want two Minions flanking the Demon at seat one.',
    ruling:
      'Seats eight and two can be the Minions. Those three seats are consecutive even if your written list splits them.',
  },
  lleech: {
    situation:
      'The town executes the Lleech while the host is alive. The next day they execute the host.',
    ruling:
      'Keep the Lleech alive after the first execution. Resolve both deaths on the second, then check for a successor.',
  },
  alhadikhia: {
    situation: 'Two people choose life. The third chooses death but survives due to protection.',
    ruling:
      'All three are alive at the check, so apply the group death effect. Resolve any remaining protection normally.',
  },
  riot: {
    situation: 'The first nominee dies and freezes rather than naming someone.',
    ruling:
      'Give a short countdown. If they still have no choice, name a living player yourself and continue the chain.',
  },
  leviathan: {
    situation: 'Town executed a good player on day one and an evil Minion on day two.',
    ruling:
      'They have already used their one safe good execution. A second good execution loses even though the Minion died between them.',
  },
};
