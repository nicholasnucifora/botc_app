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
      'A healthy, sober Spy can be your Townsfolk. An Apprentice with the Spy ability can do this too. A known Traveller usually gives away the other player, so the app avoids suggesting one as a decoy.',
      'On a mixed script, choose a fresh clue each time she comes back to life. Check who has the character now. A second Washerwoman still has her own clue.',
      'The Poisoner acts before her on night 1. If she’s poisoned you choose the clue. With a working Vortox, make it false. A Barista’s truth effect takes priority.',
    ],
  },
  librarian: {
    tip: 'Night 1: learns that 1 of 2 players is a certain Outsider (or that there are none). Spots the Drunk; a Spy can show up as an Outsider.',
    run: [
      'First night: show an Outsider token and point to 2 players, one of whom has it. With no Outsiders in play, show "0" instead.',
    ],
    edge: [
      'If the Drunk is the one, show the Drunk token, not the Townsfolk they think they are.',
      'A Spy can register as an Outsider. If the only Outsider is a sober, healthy Recluse, you can register them as a Minion or Demon and show zero. A Barista requiring true information rules out both tricks.',
      'An impaired Librarian can get zero with Outsiders in play. If a Vortox requires false information, check whether zero would be true first.',
    ],
  },
  investigator: {
    tip: 'Night 1: learns that 1 of 2 players is a certain Minion. A Recluse can show up as a Minion to them.',
    run: [
      'First night: show a Minion token and point to 2 players, one of whom has that character.',
    ],
    edge: [
      'A Recluse might register as a Minion (your call), so they can be the right player.',
      'A poisoned Recluse can’t stand in for a Minion. A poisoned Investigator can get an invented clue. A working Vortox requires false information unless the Barista requires truth.',
    ],
  },
  chef: {
    tip: 'Night 1: how many pairs of evil players sit next to each other. The Spy and the Recluse can change the count.',
    run: ['First night: show the number of pairs of evil players sitting next to each other.'],
    edge: [
      '3 evil players in a row make 2 pairs; 4 in a row make 3. The circle wraps around.',
      'Decide separately for each pair. With the Recluse between the Imp and Poisoner, you can count neither pair, either one, or both. A Spy can count as good on just one side too.',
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
      'They can choose dead players, and themself. The red herring can be the Fortune Teller or a good Traveller. If this ability first appears mid-game, choose privately when prompted. A later copy uses the existing mark.',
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
      'An exile gives no clue. The Virgin’s instant execution counts if someone dies. If two players die by execution after a Butcher vote, tap either on the circle and show only that character. A later role change doesn’t rewrite the clue.',
    ],
  },
  monk: {
    tip: 'Each night after the first: protects a player from the Demon. Nights with no death set the town guessing.',
    run: [
      'Each night after the first: they choose a player (not themself), who is safe from the Demon tonight.',
    ],
    edge: [
      'On a mixed sheet, safety also stops Demon poison and Vortox misinformation tonight. A Minion can still poison the protected player.',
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
      'Only a night death while they have the ability counts. Turning someone into a Ravenkeeper after they died doesn’t wake them.',
      'The Drunk shows as the Drunk; the Spy and the Recluse might show as something else (your call).',
      'If drunk or poisoned when they die, they can learn any character. This includes a Pukka kill even after you remove the poison. A working Vortox requires a false clue.',
    ],
  },
  virgin: {
    tip: 'Only the first nomination matters. A Townsfolk nominator is executed immediately. A Spy might register as a Townsfolk, so this doesn’t prove both are good.',
    run: [
      'Record the first nomination with “Virgin nominated”. If a Townsfolk nominated, resolve the execution immediately. Check for a Butcher before ending the day.',
    ],
    edge: [
      'Used up after the first nomination, whatever happens: a non-Townsfolk nominator, or the Virgin drunk or poisoned.',
      'The Drunk isn’t a Townsfolk, so nothing happens. The Spy might register as one (your call).',
      'If the Witch kills the nominator first, the nomination still counts. Record the Virgin straight away. Executing an already dead player gives the Undertaker no new clue.',
      'If two people are Virgins, use the button with the nominee’s name. Only that player spends their first nomination.',
      'A Bishop makes you the nominator. Mark the first nomination and continue to the vote. Nobody is executed by the Virgin. A Butcher makes their own extra nomination.',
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
      'If the Imp dies, check for a working Scarlet Woman. Count at least five living players just before the shot, excluding Travellers.',
      'Choose the shooter by name. A second Slayer can shoot the new Imp after the Scarlet Woman takes over. A Philosopher who was poisoned when choosing Slayer never gained a shot, even after sobering up.',
      'Anyone can claim to shoot: if they’re not the Slayer, nothing happens, just like a miss.',
    ],
  },
  soldier: {
    tip: 'The Demon can’t kill them. A popular claim for evil, and a reason for a night with no death.',
    run: ['Nothing to wake for: the Demon’s kill fails on them.'],
    edge: [
      'A Soldier also resists poison from the Pukka, No Dashii and Vigormortis. A No Dashii does not skip past the Soldier.',
      'A Minion can still poison them. While drunk or poisoned they can die to the Demon.',
      'A night with no death could be the Soldier, the Monk, or the Mayor’s bounce onto someone safe.',
    ],
  },
  mayor: {
    tip: 'With 3 alive and no execution, the Mayor’s team wins. At night you can pass a fatal attack to another player.',
    run: [
      'With exactly three alive and no execution today, the Mayor wins for their current team at dusk. This is normally good.',
      'When the Mayor would die at night, choose the Mayor to let them die or choose someone else to take the attack. The Assassin bypasses this choice.',
    ],
    edge: [
      'Travellers count towards the 3. An exile doesn’t stop the win; a failed or tied vote means no execution; executing a dead player does count as one.',
      'The original attacker still matters. A Soldier is safe from the Imp, but could die in the Mayor’s place if the Harlot caused the death. A dead player can take the attack harmlessly.',
      'A drunk or poisoned Mayor has neither effect. A Mayor who is already safe cannot redirect the death.',
      'While a Zombuul registers as dead, three other living players can win through the Mayor. If that Zombuul is drunk or poisoned, the Mayor counts them as alive again. They always count towards the ordinary evil win.',
      'A Bone Collector can restore a dead Mayor’s ability. Still count only living players.',
      'A good Mayor and Vortox can trigger together. Good wins that tie unless a working Evil Twin pair blocks good.',
    ],
  },
  butler: {
    tip: 'Picks a Master each night and may only vote when the Master does. Simple to run, and an easy claim for evil.',
    run: [
      'Each night: they choose a Master (not themself). Tomorrow, they may only vote while their Master votes.',
    ],
    edge: [
      'It’s theirs to follow: you don’t police it.',
      'They may choose any other player, even a dead one. If the Barista gives two turns and they choose different Masters, the app treats both choices as restrictions. Explain that both should vote. Count hands normally.',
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
      'A Drunk “Slayer” shot is still spent. Even a Barista can’t give the Drunk a real shot or a Monk’s protection. If the Barista requires true information, give a true clue on a pretend information turn.',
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
    tip: 'If they die by execution, their team loses.',
    run: [
      'Check the Saint’s current team. An execution death normally means evil wins, but an evil Saint loses for evil.',
    ],
    edge: [
      'Only execution: killed at night, nothing happens.',
      'A drunk or poisoned Saint cannot lose through this ability. If only two non-Travellers remain alive with the Demon, evil can still win.',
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
      'Make a fresh choice for each ability. A Spy can trigger a Virgin and still register as good to a Pacifist. If they survive, there’s no death for the Undertaker, Minstrel or Godfather.',
      'Back up their bluff: a Spy claiming to be the Fortune Teller can show as the Fortune Teller to the Ravenkeeper.',
    ],
  },
  scarletwoman: {
    tip: 'Becomes the Demon if the Demon dies while 5 or more are alive, so an early Slayer shot or execution won’t end the game.',
    run: [
      'If the Demon dies with at least five living players excluding Travellers, she immediately becomes that same Demon. In Trouble Brewing that’s the Imp.',
    ],
    edge: [
      'Count the players alive just before the Demon died.',
      'If a Pit-Hag adds a Pukka and the Imp dies, check whether she becomes the Imp even while the Pukka lives. A successful Fang Gu jump already has its replacement, so she stays the Scarlet Woman.',
      'With a Zombuul, check when it first appears to die. If she qualifies, she becomes a second living Zombuul. If she misses that chance, check again only if it dies while unable to register as dead, for example while poisoned.',
      'By day, tell her at her night step. After a starpass at night, she’s woken as the new Imp.',
      'Below five, she has no automatic takeover. If the Imp kills themself, a living Scarlet Woman can still be chosen as the Minion to take over.',
      'An impaired Scarlet Woman has no automatic takeover. She is still a Minion for the Imp’s own ability.',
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
      'A Barista bonus on the new Imp gives no extra attack after a starpass. On a later night, a Bone Collector can restore the old Imp. Wake each separately. The dead Imp can kill but cannot die again to pass the role.',
      'An Innkeeper protecting the Imp also stops a starpass. If the last Demon dies with no living Minion, good normally wins. Check for special rules such as the Evil Twin.',
    ],
  },
};
