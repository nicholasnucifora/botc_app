import type { CharacterGuide } from './types';

/** Trouble Brewing. Rulings: docs/RULES_TROUBLE_BREWING.md §3. */
export const TROUBLE_BREWING_GUIDE: Readonly<Record<string, CharacterGuide>> = {
  washerwoman: {
    tip: 'Night 1: learns that 1 of 2 players is a certain Townsfolk. Easy to run; a Spy can show up as a Townsfolk to her.',
    run: [
      'First night: show a Townsfolk token and point to 2 players. One of them has that character; the other is anyone else.',
    ],
    edge: [
      'The Drunk isn’t a Townsfolk: they can be the other player, but never the right one for the Townsfolk they think they are.',
      'A Spy might register as a Townsfolk (your call), so they can be the right player.',
      'On a mixed script, choose a fresh clue each time she comes back to life. Check who has the character now. A second Washerwoman still has her own clue.',
      'The Poisoner acts before her on night 1. If she’s poisoned, any token and any 2 players will do.',
    ],
  },
  librarian: {
    tip: 'Night 1: learns that 1 of 2 players is a certain Outsider (or that there are none). Spots the Drunk; a Spy can show up as an Outsider.',
    run: [
      'First night: show an Outsider token and point to 2 players, one of whom has it. With no Outsiders in play, show "0" instead.',
    ],
    edge: [
      'If the Drunk is the one, show the Drunk token, not the Townsfolk they think they are.',
      'A Spy might register as an Outsider (your call).',
      'Drunk or poisoned: anything goes, even "0" when there are Outsiders.',
    ],
  },
  investigator: {
    tip: 'Night 1: learns that 1 of 2 players is a certain Minion. A Recluse can show up as a Minion to them.',
    run: [
      'First night: show a Minion token and point to 2 players, one of whom has that character.',
    ],
    edge: [
      'A Recluse might register as a Minion (your call), so they can be the right player.',
      'Drunk or poisoned: any Minion, any 2 players.',
    ],
  },
  chef: {
    tip: 'Night 1: how many pairs of evil players sit next to each other. The Spy and the Recluse can change the count.',
    run: ['First night: show the number of pairs of evil players sitting next to each other.'],
    edge: [
      '3 evil players in a row make 2 pairs; 4 in a row make 3. The circle wraps around.',
      'The Recluse might count as evil, and the Spy as good (your call).',
      'Evil Travellers already in the circle count.',
    ],
  },
  empath: {
    tip: 'Each night: how many of their alive neighbours are evil. Strong info, so the Poisoner’s favourite target.',
    run: ['Each night: show how many of their 2 nearest living neighbours are evil: 0, 1 or 2.'],
    edge: [
      'Skip over dead players to the nearest living one on each side, including anyone killed earlier tonight.',
      'Travellers count. The Recluse might count as evil, and the Spy as good (your call).',
    ],
  },
  fortuneteller: {
    tip: 'Each night: picks 2 players and learns if either is a Demon. Comes with a red herring, a good player who looks like a Demon to them.',
    run: [
      'Each night: they choose 2 players. Nod if either is the Demon or the red herring; shake your head if not.',
      'When making the bag, tap Random or choose a good character. Whoever draws it is the red herring and reads as a Demon to the Fortune Teller all game.',
    ],
    edge: [
      'They can choose dead players, and themself. The red herring can be the Fortune Teller.',
      'A dead Demon still counts, like the old Imp after a starpass.',
      'The Recluse might register as the Demon too (your call), separately from the red herring.',
    ],
  },
  undertaker: {
    tip: 'Each night after an execution: learns the executed player’s character. Needs executions; the Spy and the Recluse can show up as something else.',
    run: [
      'Each night after the first, if someone died by execution today: show that player’s character token.',
    ],
    edge: [
      'No death by execution today (nobody executed, a protected execution, or a dead player executed): they learn nothing.',
      'An executed Drunk shows as the Drunk. The Spy and the Recluse might show as something else (your call).',
      'An exile isn’t an execution. The Virgin’s instant execution is.',
    ],
  },
  monk: {
    tip: 'Each night after the first: protects a player from the Demon. Nights with no death set the town guessing.',
    run: [
      'Each night after the first: they choose a player (not themself), who is safe from the Demon tonight.',
    ],
    edge: [
      'If the Imp chooses itself while the Monk protects it, nothing happens: no death, no starpass.',
      'If the Mayor is protected, the Mayor’s bounce never comes into it.',
      'Drunk or poisoned: they protect nobody.',
    ],
  },
  ravenkeeper: {
    tip: 'If they die at night, they learn one player’s character. Gives the Demon a reason not to kill them, so it’s often kept quiet.',
    run: [
      'If they die at night, wake them that night: they choose any player, and you show that player’s character.',
    ],
    edge: [
      'Only a death at night counts (the Demon, or the Mayor’s bounce). Executed, they learn nothing.',
      'The Drunk shows as the Drunk; the Spy and the Recluse might show as something else (your call).',
      'Drunk or poisoned when they die: show any character you like.',
    ],
  },
  virgin: {
    tip: 'The first time a Townsfolk nominates them, that player is executed on the spot, proving both good. The Drunk doesn’t count as a Townsfolk; the Spy might.',
    run: [
      'The first time they’re nominated: if the nominator is a Townsfolk, that player is executed at once and the day ends. Record it with "Virgin nominated".',
    ],
    edge: [
      'Used up after the first nomination, whatever happens: a non-Townsfolk nominator, or the Virgin drunk or poisoned.',
      'The Drunk isn’t a Townsfolk, so nothing happens. The Spy might register as one (your call).',
      'The instant execution is the day’s execution: the Undertaker learns the nominator’s character.',
    ],
  },
  slayer: {
    tip: 'Once a game, shoots a player in public: the Demon dies. A Recluse might die to it too (your call).',
    run: [
      'Once a game, by day, they publicly choose a player: if it’s the Demon, the Demon dies. Record it with "Slayer shot".',
    ],
    edge: [
      'Used up even if it misses, or they’re drunk or poisoned.',
      'A Recluse might register as the Demon and die (your call). The real Demon lives on.',
      'If the Imp dies, the Scarlet Woman may take over (5 or more alive).',
      'Anyone can claim to shoot: if they’re not the Slayer, nothing happens, just like a miss.',
    ],
  },
  soldier: {
    tip: 'The Demon can’t kill them. A popular claim for evil, and a reason for a night with no death.',
    run: ['Nothing to wake for: the Demon’s kill fails on them.'],
    edge: [
      'Drunk or poisoned: the Demon can kill them.',
      'A night with no death could be the Soldier, the Monk, or the Mayor’s bounce onto someone safe.',
    ],
  },
  mayor: {
    tip: 'With 3 alive and no execution, good wins. If the Demon attacks them, you may have someone else die instead: a handy way to balance the game.',
    run: [
      'If exactly 3 players are alive and nobody is executed today, good wins at dusk. The app asks at the end of the day.',
      'If the Demon attacks them at night, you may choose another player to die instead (the app asks).',
    ],
    edge: [
      'Travellers count towards the 3. An exile doesn’t stop the win; a failed or tied vote means no execution; executing a dead player does count as one.',
      'Bouncing onto a dead player, the Soldier or a Monk-protected player means nobody dies.',
      'Drunk or poisoned: no win and no bounce.',
    ],
  },
  butler: {
    tip: 'Picks a Master each night and may only vote when the Master does. Simple to run, and an easy claim for evil.',
    run: [
      'Each night: they choose a Master (not themself). Tomorrow, they may only vote while their Master votes.',
    ],
    edge: [
      'It’s theirs to follow: you don’t police it.',
      'The Master can be anyone, even a dead player.',
      'Drunk or poisoned: they can really vote freely (they don’t know it).',
    ],
  },
  drunk: {
    tip: 'Thinks they’re a Townsfolk (you pick which, from those not in play) and learns whatever you like. An info character makes for the most interesting doubt.',
    run: [
      'When you make the bag, choose a Townsfolk not in play for them to think they are: that token goes in the bag instead.',
      'Run them exactly as that character, waking them at its time, but their ability never works and what they learn is up to you.',
    ],
    edge: [
      'They never learn they’re the Drunk. To every ability they’re the Drunk, an Outsider: the Librarian or the Undertaker sees "Drunk".',
      'They’re not a Townsfolk, so nominating the Virgin does nothing.',
      'A Drunk "Slayer" shot does nothing, but it’s still used up.',
    ],
  },
  recluse: {
    tip: 'Might register as evil, a Minion or the Demon to good’s abilities (and the Slayer). Use it now and then to sow doubt, not every time.',
    run: [
      'Nothing to wake for. Whenever an ability checks them, decide whether they register as evil, as a Minion or as the Demon (the app asks).',
    ],
    edge: [
      'Decide fresh each time: a Fortune Teller "yes" one night, nothing the next.',
      'It works even when they’re dead.',
      'They can register as the Demon to the Slayer, and die.',
    ],
  },
  saint: {
    tip: 'If executed, good loses. Raises the stakes of every execution.',
    run: ['Nothing to do. If they die by execution, evil wins.'],
    edge: [
      'Only execution: killed at night, nothing happens.',
      'Drunk or poisoned when executed: the game goes on.',
      'Executed but protected from dying: no loss.',
    ],
  },
  poisoner: {
    tip: 'Poisons a player each night (until dusk tomorrow), so their info can be wrong. Only scary with info characters to poison: pair it with them.',
    run: [
      'Each night: they choose a player, who is poisoned tonight and tomorrow, until dusk. Give that player wrong info if it suits the game.',
    ],
    edge: [
      'On night 1 they act before the info characters, so their target’s first info can be wrong.',
      'The poison ends at once if the Poisoner dies or becomes the Imp.',
      'They can poison themself or an evil player. A poisoned Imp can’t kill.',
    ],
  },
  spy: {
    tip: 'Sees the grimoire every night and might register as good. Strongest against characters that check who’s good or evil, or who’s who.',
    run: [
      'Each night: show them the grimoire for as long as they like.',
      'Whenever an ability checks them, decide whether they register as good, or as a Townsfolk or Outsider (the app asks).',
    ],
    edge: [
      'It works even when they’re dead.',
      'If they nominate the Virgin and register as a Townsfolk, they’re executed.',
      'Back up their bluff: a Spy claiming to be the Fortune Teller can show as the Fortune Teller to the Ravenkeeper.',
    ],
  },
  scarletwoman: {
    tip: 'Becomes the Demon if the Demon dies while 5 or more are alive, so an early Slayer shot or execution won’t end the game.',
    run: [
      'If the Demon dies while 5 or more players are alive (not counting Travellers), she becomes the Imp at once.',
    ],
    edge: [
      'Count the players alive just before the Demon died.',
      'By day, tell her at her night step. After a starpass at night, she’s woken as the new Imp.',
      'With fewer than 5 alive, the Demon dying means good wins.',
      'Drunk or poisoned: she doesn’t take over.',
    ],
  },
  baron: {
    tip: 'Adds 2 Outsiders instead of 2 Townsfolk: less info for good. Hard on good with few players.',
    run: ['Setup only: 2 Townsfolk become 2 Outsiders. The app counts it for you.'],
    edge: [
      'Nothing to do in the game. Evil may claim a Baron is in play to explain extra Outsiders.',
    ],
  },
  imp: {
    tip: 'Kills each night after the first. Can kill itself to make a Minion the new Imp (a starpass).',
    run: ['Each night after the first: they choose a player, who dies.'],
    edge: [
      'If they choose themself, they die and a living Minion becomes the Imp: you choose which, but the Scarlet Woman must, if she can. Wake the new Imp to tell them; they don’t kill that night.',
      'Stopped by the Monk, a sober Soldier, the Mayor’s bounce, or the Imp being poisoned.',
      'Choosing a dead player does nothing.',
      'A starpass with no living Minion means the Demon is dead: good wins.',
    ],
  },
};
