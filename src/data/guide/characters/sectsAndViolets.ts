import type { CharacterGuide } from './types';

/** Sects & Violets. Rulings: docs/RULES_SECTS_AND_VIOLETS.md. */
export const SECTS_AND_VIOLETS_GUIDE: Readonly<Record<string, CharacterGuide>> = {
  clockmaker: {
    tip: 'Night 1: how many steps from the Demon to its nearest Minion. Simple info that’s hard to fake well.',
    run: [
      'First night: show how many steps it is from the Demon to its nearest Minion, the shorter way round (sitting next to each other is 1).',
    ],
    edge: [
      'If the Pit-Hag creates a Clockmaker and a Barber moves that token later the same night, give each new Clockmaker a number when they get the role.',
      'Evil Travellers add a seat to the distance but never count as Minions.',
      'With multiple living Demons, the app suggests the shortest distance from any of them to a Minion. If all Demons are dead, it compares the dead ones.',
      'With the Vortox, give a wrong number.',
    ],
  },
  dreamer: {
    tip: 'Each night: picks a player and is shown 2 characters, 1 good and 1 evil, one of them theirs. Strong, so a target.',
    run: [
      'Each night: they choose a player (not themself or a Traveller). Show 1 good and 1 evil character token, one of which is that player’s.',
    ],
    edge: [
      'It goes by type: a Townsfolk or Outsider is shown with any Minion or Demon, and the other way round.',
      'A Philosopher who gained an ability shows as the Philosopher.',
      'A working Spy can register as a good character. A working Recluse can register as an evil one. For example, show the Spy as the Monk alongside the Witch. Decide that registration for this clue only.',
      'With the Vortox, neither is right.',
    ],
  },
  snakecharmer: {
    tip: 'Each night picks a player: if it’s the Demon, they swap characters and teams, and the old Demon is poisoned. A good player can become the Demon.',
    run: [
      'Each night: they choose a living player. If it’s the Demon, the two swap characters and teams: wake each to tell them. The old Demon, now the Snake Charmer, is poisoned for the rest of the game.',
    ],
    edge: [
      'Choosing anyone else, or themself, does nothing.',
      'Use the actual teams, even with a good Demon or an evil Snake Charmer. If an Apprentice finds the Demon, decide privately whether your group allows an experimental swap. A request to choose again would give the Demon away.',
      'The poison on the old Demon lasts all game, so they can’t simply swap back.',
    ],
  },
  mathematician: {
    tip: 'Each night: how many players’ abilities went wrong since dawn because of another character. Tells good how much misinformation is about; the app helps you count.',
    run: [
      'Each night: show how many players’ abilities worked abnormally since dawn because of another character’s ability.',
    ],
    edge: [
      'Not their own. A drunk or poisoned player only counts if their ability actually went wrong.',
      'Count each affected player once. A poisoned Snake Charmer who picked an ordinary Townsfolk still had a normal result. A Demon stopped by a Soldier counts as the affected player.',
      'Review the suggestions and include anything you handled at the table. You decide the number.',
    ],
  },
  flowergirl: {
    tip: 'Each night after the first: whether a Demon voted today. Record the votes on the Day screen and the app works it out.',
    run: ['Each night after the first: nod if a Demon voted today, shake your head if not.'],
    edge: [
      'Any vote today counts, whether or not anyone was executed. Dead Demons count.',
      'Record the votes on the Day screen and the app works it out, or mark it by hand.',
    ],
  },
  towncrier: {
    tip: 'Each night after the first: whether a Minion nominated today. Record nominations on the Day screen and the app works it out.',
    run: ['Each night after the first: nod if a Minion nominated today, shake your head if not.'],
    edge: [
      'Calling for an exile isn’t a nomination.',
      'Record nominations on the Day screen and the app works it out, or mark it by hand.',
    ],
  },
  oracle: {
    tip: 'Each night after the first: how many dead players are evil. Gets stronger as the game goes on.',
    run: ['Each night after the first: show how many dead players are evil.'],
    edge: [
      'Count who’s evil now. Include dead evil Travellers and players who turned evil.',
      'With everyone alive the truth is zero. Under a working Vortox, give a different number even if it sounds impossible.',
    ],
  },
  savant: {
    tip: 'May visit you each day: you tell them 2 things, 1 true and 1 false. Takes some thought; the Day screen’s Savant tool suggests some.',
    run: [
      'Each day they may visit you privately: tell them 2 things, 1 true and 1 false. The Day screen’s Savant tool suggests some.',
    ],
    edge: [
      'Drunk or poisoned: both can be true, or both false.',
      'With the Vortox: both false.',
      'Make it useful, like a Townsfolk’s info would be, but don’t name the Demon outright.',
      'For yesterday’s votes or last night’s choices, use the teams and characters at the time. Someone who turned evil afterward may have voted while good.',
    ],
  },
  seamstress: {
    tip: 'Once a game: learns whether 2 players are on the same team.',
    run: [
      'Once a game, at night: they may choose 2 players (not themself). Nod if they’re the same alignment.',
    ],
    edge: [
      'They can wait: it’s offered each night until used.',
      'Dead players and Travellers can be chosen.',
    ],
  },
  philosopher: {
    tip: 'Once a game: picks a good character and gains its ability. If someone has that character, they’re drunk.',
    run: [
      'Once a game, at night: they may choose a good character and gain its ability from then on. If someone has that character, that player is drunk.',
    ],
    edge: [
      'They act at that character’s time, starting tonight if it comes later.',
      'If the Philosopher dies or becomes drunk or poisoned, the drunk player is sober again.',
      'If the Pit-Hag later makes that character, the new holder is drunk too. After a Barber swap the drunkenness follows the token.',
      'They still register as the Philosopher.',
      'The Bone Collector or Barista can give them another choice. They may take the same ability afresh, replace it or pass. The app keeps one borrowed ability at a time. A fresh choice ends the previous drunkenness.',
      'A choice made while drunk or poisoned never took effect. Usually keep waking them as if it did. For a failed Lunatic choice, stop pretending when they sober up.',
      'If they name an active Goon first, the Goon makes them drunk. They spend their choice and gain nothing. If no Goon is in play, they can gain that ability.',
      'For Lunatic, choose their pretend Demon privately. Keep their actual team. Tell the Demon whose picks to follow, and keep taking the real Lunatic’s choices in private.',
    ],
  },
  artist: {
    tip: 'Once a game: asks you any yes/no question in private. Answer truthfully (or "I don’t know"), unless they’re drunk or poisoned, or the Vortox is in play.',
    run: [
      'Once a game, by day: they ask you any yes/no question privately. Answer yes, no, or "I don’t know". Tap them on the Day screen to mark it used.',
    ],
    edge: ['Drunk or poisoned: any answer. With the Vortox: a false answer.'],
  },
  juggler: {
    tip: 'On their first day, guesses up to 5 players’ characters in public; that night, learns how many were right.',
    run: [
      'On their first day, they publicly guess up to 5 players’ characters (record them with "Juggler guesses"). That night, show how many were right.',
    ],
    edge: [
      'Right as of when they guessed.',
      'If their first day passes without guessing, they can’t later.',
      'Use their health when giving the answer. A dead Juggler may guess in public. If the Bone Collector restores them that night, give the result privately.',
      'A resurrection gives them a fresh first day. Set aside guesses from an earlier life.',
    ],
  },
  sage: {
    tip: 'If the Demon kills them, they learn it’s one of 2 players.',
    run: [
      'If the Demon kills them, wake them that night and point to 2 players: one is the Demon.',
    ],
    edge: [
      'If the Pukka kills a poisoned Sage, you can give a false pair even though the poison token has come off.',
      'Moving a Sage token onto someone who already died cannot give them a clue.',
      'If the Barber moves the ability away before the Sage wakes, pause before confirming the swap. Decide whether the original victim gets the clue. Give it privately now if you allow it. The new holder gets no clue for the earlier death.',
      'Only a Demon’s attack counts. If two Demons are alive, include the actual attacker in the true pair, even if the Barber later moved their token. A Pit-Hag death gives no clue.',
      'On a mixed sheet, you may count a healthy, sober Recluse as the Demon for this clue.',
      'With the Vortox, give a false pair. Leave the actual Demon out and make sure neither player registers as the Demon for this clue.',
    ],
  },
  mutant: {
    tip: 'Mustn’t claim to be an Outsider: if they do, you may execute them. Evil loves to make the Mutant slip.',
    run: [
      'If they say or hint they’re an Outsider, you may execute them, at any time (use Execution).',
    ],
    edge: [
      'It counts as the day’s execution.',
      'You judge whether they broke it. Drunk or poisoned: no penalty.',
    ],
  },
  sweetheart: {
    tip: 'When they die, someone is drunk for the rest of the game (you choose who).',
    run: ['When they die (any way), choose a player who is drunk for the rest of the game.'],
    edge: ['Usually a Townsfolk, but it can be anyone, even an evil player.'],
  },
  barber: {
    tip: 'If they die, the Demon may swap 2 players’ characters that night. Chaos for good, so the Demon may want them dead.',
    run: [
      'If they died today or tonight, that night the Demon may choose 2 players (not another Demon) to swap characters. Wake each to tell them.',
    ],
    edge: [
      'Normally swap two Travellers or two regular characters. For a mixed pair, ask for a new choice unless everyone agreed to experiment. Announce any new Traveller identities without revealing teams.',
      'Check the Barber at the moment of death. Sobering up at dusk cannot restore a missed swap.',
      'If several Demons live, privately choose just one to wake. The chooser may include themself and dead players. If they pick another Demon, ask for a new pair privately.',
      'Both players keep their teams and start fresh as their new characters. An old Philosopher’s borrowed ability stays behind.',
      'On a mixed sheet, move the Lunatic’s believed Demon or the Drunk’s believed Townsfolk with them. Keep the real token private. With Tor, skip both new role reveals.',
    ],
  },
  klutz: {
    tip: 'When they learn they died, they must pick a living player in public: if that player counts as evil, the Klutz’s team loses.',
    run: [
      'When they learn they died, they must publicly choose a living player (record it with "Klutz chooses"). If they count as evil, the Klutz’s team loses.',
    ],
    edge: [
      'The Revolutionary can make a partner count as the other team for this check. That spends the pair’s one use. Their real team stays the same.',
      'A sober, healthy Spy may count as good and a sober, healthy Recluse as evil. Usually use their real team so the players decide the outcome. The Vortox doesn’t change this check.',
      'A drunk Klutz has no ability.',
    ],
  },
  eviltwin: {
    tip: 'The Twins know each other. Executing the good one gives evil the win. While both live, good can’t win.',
    run: [
      'Choose a good twin during setup. On the first night, wake the pair together. Wait for eye contact, show each the other’s character, then put both back to sleep.',
    ],
    edge: [
      'While both live, good can’t win at all, not even by the Mayor or the Klutz.',
      'If a good player becomes the Evil Twin, choose an evil partner. If a team change puts both Twins on the same side, choose a new partner. Introduce the new pair privately.',
      'Executing the good twin gives evil the win while this ability works. A dead Evil Twin can retain that threat through the Vigormortis. Both twins must live to keep good from winning.',
      'With two pairs, introduce each pair separately. One working pair can still block good after the other breaks. Exiling a Traveller never triggers the execution loss.',
      'With Tor, wake one Twin at a time. Show each only their partner’s character.',
      'Drunk or poisoned: neither rule applies.',
    ],
  },
  witch: {
    tip: 'Each night curses a player: if they nominate tomorrow, they die. Stops working once only 3 are alive.',
    run: [
      'Each night: they choose a player. If that player nominates tomorrow, they die at once (record it from the note), and nominations carry on.',
    ],
    edge: [
      'Remove the curse at three living players, even when a Traveller leaving brings the count down. A fourth player returning later cannot bring that curse back. With two Witches, check each caster separately.',
      'Calling for an exile isn’t nominating.',
    ],
  },
  cerenovus: {
    tip: 'Each night tells a player to be "mad" that they’re a good character tomorrow, or risk execution (your judgement). Muddies good’s claims.',
    run: [
      'Each night: they choose a player and a good character. Wake that player to tell them: tomorrow they must be "mad" that they’re that character, or might be executed.',
    ],
    edge: [
      'Dead players can be chosen.',
      'You judge whether they tried. Executing them for it counts as the day’s execution.',
      'If a Barista grants two turns, tell each target separately. Both assignments appear privately during the day.',
    ],
  },
  pithag: {
    tip: 'Each night after the first: turns a player into a character that’s not in play. If it makes a Demon, you choose who dies that night.',
    run: [
      'Each night after the first: they choose a player and a character. If that character isn’t in play, the player becomes it, keeping their alignment. Wake them to tell them.',
    ],
    edge: [
      'On a mixed sheet, they can make the Drunk if nobody is the Drunk. Privately pick the Townsfolk the new Drunk believes they are. You can keep their previous Townsfolk token and let them sleep through the change. Their ability stops working.',
      'If they choose a Traveller, normally ask them to choose again before checking whether the token is in play. Only allow an experimental change if everyone agreed and the Traveller can stay.',
      'Give a new character their starting information tonight. A new Clockmaker gets a number.',
      'Stop choosing deaths as soon as a team wins. If two living non-Travellers remain and a Demon survives, another death cannot undo the evil win.',
      'If they make a Demon, choose deaths one at a time. If a Sweetheart dies, choose who becomes drunk before the next death.',
      'There can be 2 Demons: good only wins when every Demon is dead.',
      'The app’s reading: turning the only Demon into something else leaves no Demon, so good wins.',
    ],
  },
  fanggu: {
    tip: 'Kills each night after the first. The first Outsider it kills becomes the Fang Gu instead, and the old one dies. Adds 1 Outsider.',
    run: [
      'Setup: 1 more Outsider (the app counts it).',
      'Each night after the first: they choose a player, who dies. The first time that’s an Outsider, the Outsider becomes an evil Fang Gu instead and the old one dies. Wake the new one to tell them.',
    ],
    edge: [
      'If the Monk saves the old Fang Gu, the victim dies normally and the jump remains available. If the Monk saves the victim, neither dies.',
      'A Spy can count as an Outsider. A Recluse can count as a Minion instead. Usually use their real type.',
      'It only jumps once a game. A protected Outsider who survives the attack leaves that jump available.',
    ],
  },
  vigormortis: {
    tip: 'Kills each night after the first. Minions it kills keep their ability and poison a Townsfolk neighbour. Removes 1 Outsider.',
    run: [
      'Remove an Outsider at setup if there is one. With none to remove, leave the Townsfolk count alone.',
      'At seven players the Baron adds two Outsiders. Counting the Vigormortis afterwards leaves one. Applying it first to the empty pile leaves two. Agree the order with the group without saying which characters were drawn.',
      'Each night after the first: they choose a player, who dies. A Minion it kills keeps their ability, and one of that Minion’s Townsfolk neighbours is poisoned (your call which side).',
    ],
    edge: [
      'A Recluse can count as a Minion and a Spy can count as a non-Minion. Decide on the actual victim after any redirection.',
      'Demon protection blocks the poison while it lasts. Keep the chosen neighbour marked.',
      'Each killed Minion has a separate poisoned neighbour. Skip Outsiders, Minions and Travellers in each direction. Dead Townsfolk still count.',
      'If seats or roles change and the chosen neighbour is now out of range, choose a replacement privately. A dead Minion turned into a Townsfolk or Outsider loses their extra ability and ends their poison.',
      'When the Vigormortis dies, the poison ends and the dead Minions lose their abilities. A Bone Collector visit cannot revive the old poison. On a mixed sheet, a Mastermind who kept their ability keeps it even then.',
    ],
  },
  nodashii: {
    tip: 'Kills each night after the first. Its nearest Townsfolk on each side are poisoned, so wrong info points to where it sits.',
    run: [
      'Each night after the first: they choose a player, who dies. Its nearest Townsfolk on each side are poisoned while it lives.',
    ],
    edge: [
      'Skip Outsiders, Minions and Travellers to find them; dead Townsfolk count.',
      'If the seating changes, so does who’s poisoned.',
      'If a seat swap causes an endless loop of poison and drunkenness, the app keeps the players in the loop impaired until something breaks it.',
    ],
  },
  vortox: {
    tip: 'Kills each night after the first. Every Townsfolk’s info is false, and if nobody is executed in a day, evil wins. Plan wrong answers for every info character.',
    run: [
      'Each night after the first: they choose a player, who dies.',
      'While it lives, every Townsfolk’s info must be false (the app won’t offer the truth), and each dusk, if nobody was executed today, evil wins.',
    ],
    edge: [
      'Even drunk or poisoned Townsfolk get false info. The app also applies this to an Apprentice using a Townsfolk ability, including a daytime visit. A Barista’s sober and healthy effect takes priority.',
      'It doesn’t change being told a new character.',
      'An exile isn’t an execution.',
    ],
  },
};
