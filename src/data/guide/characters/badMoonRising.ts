import type { CharacterGuide } from './types';

/** Bad Moon Rising. Rulings: docs/RULES_BAD_MOON_RISING.md. */
export const BAD_MOON_RISING_GUIDE: Readonly<Record<string, CharacterGuide>> = {
  grandmother: {
    tip: 'Night 1: learns a good player and their character. If the Demon kills that player, she dies too.',
    run: ['First night: show her a good player and their character: her grandchild.'],
    edge: [
      'If the Demon kills the grandchild (any Demon kill, the Pukka’s too), she dies as well. Executions and other deaths don’t count.',
      'On every return to life, give her a fresh clue straight away. Only her latest grandchild counts. With the Pope, track each Grandmother separately.',
      'If she is drunk or poisoned, choose her real grandchild first. You can then show her another player and any character. Keep the real link secret.',
      'Look for the glasses on the real grandchild’s seat. If the Grandmother is still drunk or poisoned when the link resolves, she lives. If the grandchild was the Courtier keeping her drunk, their death sobers her up in time for her to die too.',
      'Drunk or poisoned when it happens: she doesn’t die.',
    ],
  },
  sailor: {
    tip: 'Each night picks a player: one of them is drunk until dusk (your call). Can’t die while sober: the Demon can only kill them on a night they’re drunk.',
    run: [
      'Each night: they choose a living player. Either that player or the Sailor is drunk until dusk (your call). If they choose themself, it’s the Sailor.',
    ],
    edge: [
      'While sober they can’t die, by any means, execution included.',
      'If you make the Sailor the drunk one, they can die that night and the next day.',
      'If they pick someone who died earlier tonight, they choose again (the app asks).',
    ],
  },
  chambermaid: {
    tip: 'Each night: picks 2 players and learns how many woke tonight for their own ability.',
    run: [
      'Each night: they choose 2 living players (not themself). Show how many of them woke tonight because of their own ability.',
    ],
    edge: [
      'Drunk or poisoned players still count if they woke for their ability.',
      'If they pick someone who died tonight, ask them to choose again. If they run out of living choices on the phone, privately point out one player who came back and confirm the name before handing it back.',
      'Count a Goon woken to learn a change of team. A Goon who stays on the same team sleeps through it.',
      'The Godfather learning there are no Outsiders counts. Showing them the Demon during Minion info doesn’t. Count each person once.',
      'On a mixed sheet, count a Mathematician who will wake later tonight.',
      'Being woken by you for something else (Minion info, the Exorcist’s Demon learning who chose them) doesn’t count.',
    ],
  },
  exorcist: {
    tip: 'Each night after the first: if they pick the Demon, the Demon learns who they are and doesn’t wake tonight.',
    run: [
      'Each night after the first: they choose a player (not the same as last night). If it’s the Demon, wake the Demon to show them who the Exorcist is; the Demon doesn’t wake to attack.',
    ],
    edge: [
      'With two Exorcists, tell the Demon about each successful choice separately. After a Barista double turn, avoid both of last night’s targets.',
      'The Demon’s other effects still happen: the Pukka’s poisoned player still dies, the Shabaloth may still bring someone back, the Po keeps its charge.',
      'A drunk or poisoned Exorcist cannot stop the attack. If the Pukka poisoned them last night, clearing the poison later cannot reveal the Exorcist.',
    ],
  },
  innkeeper: {
    tip: 'Each night after the first: 2 players can’t die tonight, but 1 of them is drunk until dusk.',
    run: [
      'Each night after the first: they choose 2 players (they can include themself). Neither can die tonight, and one of them (your call) is drunk until dusk.',
    ],
    edge: [
      'Only tonight: by day they can die as normal.',
      'The Assassin kills through it.',
      'If the Innkeeper chooses themself and you make them drunk, neither player is protected. That drunkenness lasts until dusk.',
    ],
  },
  gambler: {
    tip: 'Each night after the first: guesses a player’s character, and dies if wrong. Deaths that aren’t the Demon’s keep everyone guessing.',
    run: [
      'Each night after the first: they choose a player and guess their character. If wrong, they die.',
    ],
    edge: [
      'They can choose anyone, even a dead player or themself.',
      'Protection can save them (the Tea Lady, the Innkeeper, the Sailor).',
      'Drunk or poisoned: a wrong guess doesn’t kill them.',
    ],
  },
  gossip: {
    tip: 'May make a public statement each day: if it’s true, someone dies tonight. You judge whether it’s true, and who dies.',
    run: [
      'Mark a true public statement under Today in the private grimoire. With two Gossips, mark each separately. Choose one victim that night for each marked Gossip whose ability works.',
    ],
    edge: [
      'You judge whether it was true.',
      'Drunk or poisoned that night: nobody dies.',
      'Protection still applies to whoever you choose.',
    ],
  },
  courtier: {
    tip: 'Once a game: names a character, who’s drunk for 3 nights and 3 days. A big threat to the Demon.',
    run: [
      'Once a game, at night: they may choose a character. One player with that character is drunk for 3 nights and 3 days.',
    ],
    edge: [
      'If two people have that character, privately pick one. Only that player can trigger the Goon.',
      'Used up even if nobody has that character.',
      'It stops if the Courtier dies or becomes drunk or poisoned, and starts again if they’re sober within the time.',
      'The app’s reading: it hits whoever really has the character, not a Drunk who only thinks they do.',
    ],
  },
  professor: {
    tip: 'Once a game, at night: brings a dead Townsfolk back to life.',
    run: [
      'Once a game, at night (not the first): they may choose a dead player. If it’s a Townsfolk, they come back to life, ability and all.',
    ],
    edge: [
      'Used up either way.',
      'At dawn, announce who came back without saying why. If someone died and returned in the same night, their token never flipped. Leave them out of the announcement.',
      'They regain a spent ability. A revived Courtier can choose again. Their old choice no longer makes anyone drunk.',
      'If the Shabaloth already brought this player back tonight, give a fresh starting clue again. You can use the same answer if it still fits.',
      'Give a starting clue straight away. A revived Sailor waits until tomorrow night, but a Chambermaid can still act tonight.',
    ],
  },
  minstrel: {
    tip: 'If a Minion is executed and dies, everyone else is drunk until dusk tomorrow, the Demon too: no kill that night, but no reliable info either.',
    run: [
      'Nothing to wake for. If a Minion is executed and dies, every other player (not Travellers) is drunk until dusk tomorrow. The app adds it.',
    ],
    edge: [
      'Check who died by execution. A Spy can register as good and a Recluse as a Minion. Make this call separately from any earlier nomination or protection.',
      'A working Minstrel normally stops the Demon’s kill. A Barista can keep someone sober. If a Poisoner uses that protection to poison the Minstrel, the others sober up.',
      'A Minion executed but saved from dying: no effect.',
      'Drunk or poisoned when it happens: nothing.',
    ],
  },
  tealady: {
    tip: 'While both her alive neighbours are good, they can’t die. Makes 2 players hard to kill; the Demon has to work round her.',
    run: ['Nothing to wake for. While both her living neighbours are good, neither can die.'],
    edge: [
      'Any death, execution included. Dead neighbours are skipped to the next living player.',
      'Checked at the moment someone would die.',
      'A Spy can count as good and a Recluse can count as evil. Decide privately each time that matters. If a Saint survives execution this way, their team plays on.',
      'The Assassin kills through it. Drunk or poisoned: no protection.',
    ],
  },
  pacifist: {
    tip: 'Executed good players might not die (your call): a way to help good when they’re behind.',
    run: ['When a good player is executed, decide whether they die (the app asks).'],
    edge: [
      'It still counts as the day’s execution. Say they survived, not why.',
      'A Spy may register as good for this save. A Bone Collector can temporarily restore a dead Pacifist’s ability.',
      'If you save the Fool, they keep their own protection for later.',
    ],
  },
  fool: {
    tip: 'The first time they die, they don’t. A safe claim, and the Demon may waste a kill.',
    run: [
      'Nothing to wake for. The first time they would die, by any means, they don’t; then it’s used up.',
    ],
    edge: [
      'Drunk or poisoned at the time: they die.',
      'The Assassin kills them anyway.',
      'If someone else saves them, they keep their own protection.',
    ],
  },
  goon: {
    tip: 'The first player each night to choose them is drunk until dusk, and the Goon joins that player’s team. Can switch sides.',
    run: [
      'Each night, the first player to choose the Goon with their ability is drunk until dusk, and the Goon becomes their alignment at once.',
      'Finish that player’s turn. If the Goon changed teams, wake them alone and show the new team on the phone or signal it by hand. Keep the chooser secret.',
    ],
    edge: [
      'If the Lunatic picks the Goon first, use the Lunatic’s real team. A drunk Lunatic’s choices stay secret from the Demon. The Goon’s first pick is used up.',
      'Each Goon can trigger once a night. Check again after each hit. The first hit could kill the Poisoner and free the next Goon.',
      'Players chosen before the Goon in the same choice still count: a Shabaloth choosing the Gambler, then the Goon, still kills the Gambler.',
      'The first choice can be a Courtier naming the Goon token. A sober, healthy Assassin still kills the Goon, who switches to the Assassin’s team.',
      'The Goon can switch sides more than once. If the Pit-Hag turned an evil player into the Goon, their own ability can’t turn them good.',
      'Being woken by you doesn’t count, only abilities. The app’s reading: a drunk or poisoned Goon does nothing.',
    ],
  },
  lunatic: {
    tip: 'Thinks they’re the Demon: you fake their kills (nothing happens), and the real Demon learns who they are and whom they picked.',
    run: [
      'When you make the bag, they get a Demon token (usually the real Demon’s).',
      'Give them pretend Minions and three bluffs when the Demon gets starting information. Let them choose when their Demon would. A pretend Pukka starts on night one.',
      'The real Demon learns who the Lunatic is on the first night. Their attack screen shows the Lunatic’s choices in order with a moon ribbon on each target. They can choose someone else.',
      'Keep the Demon awake for the choice and attack together. If the Exorcist stops them, show both messages together. A drunk or poisoned Lunatic gives no new information.',
    ],
    edge: [
      'A Philosopher who takes this ability becomes the Lunatic the Demon hears about. Keep taking the original Lunatic’s choices while drunk, but withhold those picks.',
      'If a Pit-Hag creates a Lunatic, choose which Demon they think they are. A Barber swap carries the chosen Demon across. Show that token and evil even if they’re good. With Tor, keep the new role secret.',
      'Tell each living Demon separately. Show the Lunatic’s choices only to the Demons who were there at the time. Keep the other Demons, the believed token and the Lunatic’s team private.',
      'If the Barista doubles a pretend Pukka on night one, give one introduction and two pretend attacks. A Toymaker pass covers both and leaves the real Demon’s obligation unchanged.',
      'If the Pope allows two Lunatics, tell the real Demon about each working Lunatic. Keep that information from the Minions.',
      'Even with five or six players, introduce the Lunatic on night one. If the Sailor makes the Lunatic drunk afterward, keep their picks private. Leave out Minions and bluffs unless Toymaker grants them.',
      'They’re an Outsider: executing them doesn’t win the game for good.',
    ],
  },
  tinker: {
    tip: 'Might die at any time (your call): a death you can use to keep the game tense.',
    run: [
      'By day, use Things to watch. At night, open Grimoire and choose the Tinker at any point, even on night one. Their usual night step is another opportunity. Announce a night death at dawn without saying why.',
    ],
    edge: [
      'Protection still applies.',
      'Don’t use it to end the game yourself: use it to keep things tense.',
    ],
  },
  moonchild: {
    tip: 'When they learn they died, they pick a living player in public: if that player is good, they die tonight.',
    run: [
      'Give them a minute or two to choose a living player publicly when they learn they died. Record it privately in Things to watch with “Moonchild chooses”. If they forget, remind them privately. They choose again if they learn of another death of their own after returning.',
    ],
    edge: [
      'If they return and die again in the same night, the town learns of no new death. They make no new choice.',
      'Use the team at the moment of choice. A good Goon who turns evil tonight can still die. Decide any Spy or Recluse registration when recording the choice.',
      'Drunk or poisoned that night: nobody dies. Protection still applies.',
    ],
  },
  godfather: {
    tip: 'Night 1: learns which Outsiders are in play. If an Outsider died today, kills a player tonight. Adds or removes 1 Outsider (your choice).',
    run: [
      'When you make the bag: add or remove 1 Outsider (your choice; with none to remove, add one).',
      'After Minion introductions let them sleep. Wake them alone at their own step to show the Outsiders. A Sailor or Courtier could have made them drunk in between. Each night after, if an Outsider died today, they choose a player who dies.',
    ],
    edge: [
      'Only daytime Outsider deaths count. Even if two die, the Godfather picks one victim.',
      'At the first visit you may omit a working Recluse or add an Outsider for a working Spy. Show only the tokens. A Barista who requires true information removes that choice.',
      'Decide again when someone dies. A later character swap cannot add or remove an earlier Outsider death.',
    ],
  },
  devilsadvocate: {
    tip: 'Each night picks a living player who won’t die if executed tomorrow. Can save the Demon from an execution.',
    run: [
      'Each night: they choose a living player (not the same as last night). If that player is executed tomorrow, they don’t die.',
    ],
    edge: [
      'If the Barista gave you two turns last night, neither of those players is eligible tonight.',
      'It still counts as the day’s execution. Say they survived, not why.',
      'They can choose themself, or the Demon.',
    ],
  },
  assassin: {
    tip: 'Once a game, kills a player at night, whatever protects them. Strong against a town full of protection.',
    run: [
      'Once a game, at night (not the first): they may choose a player, who dies, whatever protects them.',
    ],
    edge: [
      'A healthy Assassin kills through protection. If they pick the Goon first tonight, the Goon turns evil and dies.',
      'A working Assassin kills the Zombuul for real, even on the first hit. The Mastermind gets no extra day for a night kill.',
      'The app’s reading: used up even if they’re drunk or poisoned (then nobody dies).',
    ],
  },
  mastermind: {
    tip: 'If executing the Demon would end the game, play one extra day. The team of anyone executed then loses.',
    run: [
      'If the Demon dies by execution and that would end the game, play one more night and day. An execution on that day makes the executed player’s team lose. With no execution, good usually wins because the Demon is dead.',
    ],
    edge: [
      'Play the extra day even with only two players left. An execution still decides the game if the player survives.',
      'There’s no extra day if play would continue anyway, for example after the Zombuul’s apparent death or a Scarlet Woman takeover.',
      'Only execution: a Demon killed another way ends the game as normal.',
      'If the Mastermind loses their ability, check for a win immediately. A Butcher could have them executed just after the Demon.',
      'If the Pit-Hag makes another Demon, the app keeps the deciding execution. With no execution and a living Demon, check the usual dusk rules.',
    ],
  },
  zombuul: {
    tip: 'Only kills after a day when nobody died. The first time it dies, it lives on but seems dead.',
    run: ['Each night after the first, only if nobody died today: they choose a player, who dies.'],
    edge: [
      'The first time it dies, it lives on but registers as dead: announce it as dead. It can’t nominate, has one vote left, and keeps killing.',
      'If the Shabaloth brings them back, they can survive a first death again. If they appear dead again before dawn, leave the public marker alone.',
      'Skip a Zombuul registering as dead for the Tea Lady’s living neighbours. Still count them when checking whether evil has won.',
      'If that Zombuul becomes drunk or poisoned, leave the public death marker in place. Other abilities now see a living player until the effect ends or the Zombuul really dies.',
      'The second death is real. An Assassin can kill you outright on the first hit. You also die for real if you’re drunk or poisoned when killed.',
      'With a working Scarlet Woman and at least five living non-Travellers, the first apparent death creates a second Zombuul. Tell her privately. After a day with no deaths, wake each separately. Both must really die for the usual good win.',
      'Executing an already-dead player isn’t a death, so it can still kill that night.',
    ],
  },
  pukka: {
    tip: 'Each night poisons a player, who dies the night after. Slow kills, and poisoned info.',
    run: [
      'Each night, the first too: they choose a player, who is poisoned. At their next step, the player poisoned before dies, then is healthy again.',
    ],
    edge: [
      'A Soldier or Monk-protected player can avoid the poison entirely. Protecting yesterday’s victim tonight can save them separately.',
      'Apply the new poison first. If it hits the Tea Lady, she can no longer protect yesterday’s target. Other protection can still save them.',
      'If the victim dies poisoned, the Sage or Ravenkeeper can get a false clue. Keep this in mind even after removing the poison token.',
      'A drunk Pukka poisons nobody, and while it’s drunk, its poisoned player is healthy and doesn’t die.',
      'If the Pukka poisons themself, the previous victim lives. Both attacks wait until the Pukka can act while healthy again.',
      'If the Exorcist stops the Pukka waking, the poisoned player still dies.',
    ],
  },
  shabaloth: {
    tip: 'Kills 2 players each night after the first, and one it chose last night might come back to life (your call). Lots of deaths.',
    run: [
      'After the first night, resolve the two attacks in the order the player taps or points. Check protection again after the first attack.',
      'Before it wakes, you may bring back to life one dead player it chose the night before (the app asks).',
      'A Zombuul that still registers as dead is eligible. If drunk or poisoned, a living Zombuul counts as alive for this choice.',
    ],
    edge: [
      'A protected neighbour survives if attacked before the Tea Lady. Kill the Tea Lady first and that neighbour loses her protection.',
      'Stop if the game ends or the attacker dies, even if a Scarlet Woman takes over.',
      'If the Barista gave two turns last night, check both sets of choices for possible returns.',
      'A player chosen while already dead can still come back the following night.',
      'Give a revived player any starting clue immediately. Only run a regular turn if it is still to come.',
      'Announce who returned without saying how. If someone came back and died again before dawn, leave them out of both announcements.',
    ],
  },
  po: {
    tip: 'May kill nobody, then kills 3 the next night. A quiet night doesn’t mean it’s safe.',
    run: [
      'Each night after the first: they may choose a player, who dies. If they chose nobody last time, they choose 3 tonight.',
      'Resolve the three attacks in the order chosen. Check protection after each hit. A Goon who makes the Po drunk stops that attack and the rest, leaving earlier deaths in place.',
    ],
    edge: [
      'With two Barista turns, choosing nobody on the first means choosing three on the second. A new Po starts uncharged.',
      'Choosing nobody while drunk still charges it.',
      'Nights it doesn’t wake (the Exorcist) don’t count.',
      'The app’s reading: the 3 are 3 different players.',
    ],
  },
};
