import type { CharacterGuide } from './types';

/**
 * Travellers can join any script, including for someone arriving late or leaving early. They choose
 * their character; you choose their alignment and tell them (evil ones learn who the Demon is).
 */
export const TRAVELLERS_GUIDE: Readonly<Record<string, CharacterGuide>> = {
  // ---- Trouble Brewing ----
  scapegoat: {
    tip: 'If a player on their team is executed, they might be executed instead (your call).',
    run: [
      'When someone on the Scapegoat’s team is executed, decide whether the Scapegoat goes instead (the app asks).',
    ],
    edge: [
      'It’s still the day’s one execution, whoever dies.',
      'What someone registers as counts: a Spy might count as good, a Recluse as evil (the app asks for them too).',
    ],
  },
  gunslinger: {
    tip: 'Each day, after the first vote, may shoot a player who voted: they die.',
    run: [
      'Each day, straight after the first vote is counted, they may choose a player who voted: that player dies. Record it with "Gunslinger shot".',
      'That moment is their only chance that day: if they let it pass, tap "Didn’t shoot" on their note. Where the app records nominations, it knows the moment and who voted, and does this for you.',
    ],
    edge: [
      'It’s a death, not an execution: a Saint shot this way doesn’t lose the game, and the day goes on.',
      'Once a day, even if the shot does nothing.',
      'A later vote doesn’t give them another chance, and neither does calling for a Traveller’s exile.',
    ],
  },
  beggar: {
    tip: 'Needs a donated token to vote and learns the donor’s alignment.',
    run: [
      'When a dead player offers their unused token, tap “Give vote token” and choose the donor. Tell the Beggar the donor’s alignment privately. Each hand costs one token. If you’re counting votes yourself, tap “Spend token”.',
    ],
    edge: [
      'They stay sober and healthy. On death they lose all gifts and get one ordinary ghost vote. Anyone can support an exile for free.',
    ],
  },
  bureaucrat: {
    tip: 'Each night, picks a player whose vote counts 3 times tomorrow.',
    run: [
      'Each night: they choose a player (not themself), whose vote counts as 3 tomorrow. Where the app records votes, it counts it that way once the hands are in.',
    ],
    edge: [
      'Drunk or poisoned: the vote counts as 1.',
      'Count raised hands first. Tap Done to show the weighted total. Correcting a hand after the Bureaucrat leaves keeps its original value.',
      'Chosen by the Thief too: that vote counts as minus 3.',
    ],
  },
  thief: {
    tip: 'Each night, picks a player whose vote counts against tomorrow.',
    run: [
      'Each night: they choose a player (not themself), whose vote counts as minus one tomorrow.',
    ],
    edge: ['Drunk or poisoned: the vote counts as normal.'],
  },

  // ---- Bad Moon Rising ----
  apprentice: {
    tip: 'On their first night, gains a Townsfolk ability (if good) or a Minion ability (if evil).',
    run: [
      'Their first night (night 1, or the night they join): at their step, pick a Townsfolk’s ability for a good Apprentice, or a Minion’s for an evil one. Wake them and show them its token, so they know it before they use it.',
      'If it acts that night, they use it then, in its own place in the night. From then on they wake whenever that character would.',
    ],
    edge: [
      'One not in play makes for the least confusion.',
      'An evil Apprentice can copy an Evil Twin already in play. Choose a partner for the Apprentice separately. Show that partner the Apprentice token. The Traveller still faces exile.',
      'An ability that only works on the first night works on their first night, even if they joined late.',
      'They’re still a Traveller: exiled, never executed. With the Fool’s ability, their first exile doesn’t kill them. The Virgin’s does nothing for them (Travellers aren’t nominated), and neither does the Baron’s.',
      'A Washerwoman’s, Librarian’s or Investigator’s ability gets its own info, apart from the real one’s.',
    ],
  },
  matron: {
    tip: 'Each day, may swap up to 3 pairs of players’ seats, and nobody may leave their seat to talk in private.',
    run: [
      'Keep private chats seated and between immediate neighbours. Leave anyone who has difficulty moving in place.',
      'Tap “Hand phone to Matron”. They drag or tap pairs in order, up to three. A player can move more than once. Finishing early ends the turn.',
      'Take the phone back and hold to confirm. Move the pairs in the order shown. Each player keeps their character and reminders.',
    ],
    edge: [
      'Moving seats moves neighbours: the Empath, the Tea Lady and others go by the new seating, from the swap on.',
      'Drunk or poisoned: nobody moves.',
    ],
  },
  judge: {
    tip: 'Once a game, after someone else nominates, may make that execution pass or fail.',
    run: [
      'If the Judge forces a pass, tap Execution, choose the nominee and answer Yes when asked if the Judge forced it. For an ordinary execution, answer No.',
      'For a failed vote, tap “Judge blocks execution”. The nominee gets zero votes for execution. A previous nominee can go back on the block.',
    ],
    edge: [
      'Drunk or poisoned: the vote counts as normal, and it’s still used up.',
      'Only the latest nomination counts. The Judge can’t rule on their own nomination or an exile.',
    ],
  },
  bishop: {
    tip: 'Only you can nominate, and you must nominate at least 1 player of the other team each day.',
    run: [
      'While the Bishop’s ability works, only you nominate for execution. Before closing nominations each day, nominate at least one evil player if the Bishop is good, or one good player if the Bishop is evil.',
      'In Sects & Violets, tap the Bishop as the nominator. The reminder updates as soon as you nominate someone on the opposing team. On other scripts, tap “Mark as done” yourself.',
    ],
    edge: [
      'The vote can fail and the nomination still counts. Anyone can call for an exile, which doesn’t count as a nomination.',
    ],
  },
  voudon: {
    tip: 'Only they and the dead can vote, any number of times, and no majority is needed.',
    run: [
      'While they’re alive, only the Voudon and dead players vote (the dead without using up their vote), and the most votes is enough: no half of the living needed.',
    ],
    edge: [
      'Even one vote can be enough. A tie means nobody is executed.',
      'The app keeps the voting rules from the first hand you record. If the Voudon arrives or leaves during the count, finish this vote and switch rules for the next nomination.',
      'If the Voudon is exiled, whoever is on the block stays there. To replace them, a new nominee needs more votes and at least half the living players.',
    ],
  },

  // ---- Sects & Violets ----
  barista: {
    tip: 'Each night, makes one player sober, healthy and given true info until dusk, or makes their ability work twice.',
    run: [
      'Each night: choose a player and either make them sober and healthy with true info until dusk, or make their ability work twice. Tell them which (the app adds a step).',
    ],
    edge: [
      'True information overrides the Vortox, misleading registration and the Fortune Teller’s red herring.',
      'Working twice at night: wake them, let them act, put them back to sleep, then wake them again for a second go (the app adds the step).',
      'Working twice by day: a once-a-game ability not used yet can be used twice before dusk; one already used, once more.',
    ],
  },
  harlot: {
    tip: 'Each night, may visit a player: if they agree, the Harlot learns their character, and you may have both die.',
    run: [
      'Each night after the first: they choose a living player. Hand that player the phone: it shows them the Harlot’s token and asks if they’ll let the Harlot learn their character. If they agree, show the Harlot their character, and decide whether both die.',
    ],
    edge: [
      'If the player says no, nothing happens. If the Harlot is drunk or poisoned, leave their choice asleep. Neither dies from the visit.',
      'The chosen player learns that the Harlot chose them, never who the Harlot is.',
      'Avoid ending the game just because the Demon agreed. If you choose both deaths, the app resolves the target first and stops if that settles the game.',
    ],
  },
  butcher: {
    tip: 'After the first execution each day, the Butcher can make one extra nomination.',
    run: [
      'Ask the Butcher straight away, even if the executed player survived. They can nominate someone already nominated today.',
      'Count this vote on its own. If it passes, tap “Butcher execution” to record the second execution.',
    ],
    edge: [
      'An exile doesn’t count. If the Butcher passes or the vote fails, end the day as usual.',
    ],
  },
  bonecollector: {
    tip: 'Once a game, at night, gives a dead player their ability back until dusk.',
    run: [
      'Once a game, at night (not the first): they may choose a dead player, who has their ability again until dusk, and wakes tonight if it acts at night.',
    ],
    edge: [
      'Used up once chosen.',
      'If the Bone Collector dies, the player loses the ability again.',
      'A once-a-game ability can be used again, even if it was: a dead Slayer gets another shot tomorrow.',
      'What they started knowing, they learn again tonight. An ability that acted earlier in the night has had its turn.',
    ],
  },
  deviant: {
    tip: 'If they were funny today, they can’t die by exile.',
    run: [
      'Record whether at least half the table supported exile. If so, decide whether they were funny today. If they were, they live. Either way that’s their only exile call today.',
    ],
    edge: ['You’re the judge of funny.'],
  },

  // ---- Other Travellers ----
  cacklejack: {
    tip: 'The Cacklejack picks who stays the same. You pick who changes and what they become.',
    run: [
      'Start on day one. Take their choice privately or publicly. In Things to watch, tap “Mark Not Me” and pick that player on the circle. They’re safe from this change until dawn.',
      'From night two, leave the Cacklejack asleep. If you missed the mark, record their daytime choice now. Pick someone else, alive or dead, then tap their new character. You can pick a character already in play.',
      'Confirm the change, then wake the player and show them their new token. They keep their alignment.',
    ],
    edge: [
      'The new ability starts fresh. For example, a new Chef gets their number that night, even halfway through the game.',
      'A Traveller can become another Traveller. Everyone else changes to a different character on the script.',
    ],
  },
  gangster: {
    tip: 'The Gangster needs one living neighbour’s agreement to kill the other.',
    run: [
      'When the Gangster asks to act, find the first living player on each side. Ask whether either agrees to the other’s death.',
      'Tap “Gangster deal” to record each answer. If both agree, the Gangster picks the target. Even two refusals or a protected target use up the attempt.',
    ],
    edge: ['Once they’ve made a deal, that’s it for today, even if the target survives.'],
  },
  gnome: {
    tip: 'The Gnome can kill anyone who nominates their friend, called the amigo.',
    run: [
      'Before night one, or when the Gnome joins, pick their amigo on the circle. Tell everyone the two are on the same team, keep the team secret and mark Amigo.',
      'If that player is nominated, let the Gnome speak up before voting begins. Don’t prompt them. If they use their ability, the nominator dies immediately. Run the vote as usual.',
    ],
    edge: [
      'The Gnome can do this again on later days. If their friend changes sides, the Gnome stays on their own team.',
    ],
  },
};
