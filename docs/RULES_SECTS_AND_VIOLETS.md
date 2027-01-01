# Sects & Violets — Rules Reference (engine spec)

The spec the app is built and tested against for Sects & Violets (S&V). General rules (setup counts, night order, death, Travellers, exile, wins) are as in [RULES_TROUBLE_BREWING.md](RULES_TROUBLE_BREWING.md) unless this file says otherwise. Every rule here traces to the official wiki page of the character (`https://wiki.bloodontheclocktower.com/<Name>`), or to the official character data for ability text and night order.

**Legend:** ★ Storyteller's choice: the app asks, never decides. ⚠ Easy to get wrong: needs a test.

---

## 1. What S&V changes in the engine

### 1.1 Alignment is separate from character ⚠

A player's alignment can differ from their character's team, and it changes only when an ability says so.

- **Snake Charmer** swap: the Snake Charmer becomes the Demon and turns **evil**; the Demon becomes the Snake Charmer and turns **good** ("In the strange situation that the Snake Charmer is evil, or the Demon good, swap their alignments as appropriate").
- **Fang Gu** jump: the Outsider becomes a Fang Gu and turns **evil**.
- **Pit-Hag** and **Barber**: the player's alignment is **unchanged** ("their alignment is unchanged"; "The players' alignments stay the same when they swap characters"). So there can be a good Witch, a good Demon, an evil Townsfolk.
- Everything that reads alignment (Seamstress, Oracle, Klutz, Evil Twin, wins) uses the player's current alignment, not the token's colour (Oracle: "remember to count Townsfolk and Outsider tokens that are upside-down").

### 1.2 Abilities: who has one, and when effects stop ⚠

- A player **has an ability** while alive, and also when dead if: killed by the **Vigormortis** as a Minion ("Minions you kill keep their ability", while the Vigormortis lives), or chosen by the **Bone Collector** (until dusk, and only while the Bone Collector lives: "If the Bone Collector dies, that player no longer has the ability they regained"). ⚠
- An ability **works** if the player has it and is sober and healthy.
- **Ongoing effects end when their source loses its ability**: dies, becomes drunk or poisoned, or changes character. (Philosopher: "If the Philosopher dies, the player made drunk by the Philosopher becomes sober … would also become sober if the Philosopher became drunk.") Exceptions, which last regardless:
  - **Sweetheart**: "1 player is drunk from now on" (it triggers on the Sweetheart's death).
  - **Snake Charmer** poison on the old Demon (it lasts the rest of the game, so the two can't simply swap back).
- **Barista** "Sober & Healthy" overrides any drunkenness, poison and the Vortox for that player until dusk ("is sober and healthy (even if they're also marked DRUNK or POISONED) and always gets true information"). The **Beggar** is always sober and healthy ("You are sober & healthy").
- **Once-per-game abilities used again** ⚠: the Bone Collector's chosen player may use theirs again even if they already had (the Bone Collector page). The Barista's "works twice": a once-per-game ability not used yet "may use it twice before dusk"; one already used, "they may use that ability again", which the app takes as once more (the Barista page doesn't give a number for that case).

### 1.3 Poison and drunkenness sources

| Source        | Who                                                                                                                                                              | How long                                                                |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| No Dashii ⚠   | Its nearest **Townsfolk** clockwise and counter-clockwise, alive or dead (Outsiders, Minions, Travellers skipped). Always 2. Moves at once if neighbours change. | While the No Dashii's ability works                                     |
| Vigormortis ★ | When it kills a Minion: one neighbouring Townsfolk (nearest clockwise **or** counter-clockwise: Storyteller picks)                                               | While the Vigormortis's ability works and that Minion keeps its ability |
| Snake Charmer | The old Demon, now the Snake Charmer                                                                                                                             | Rest of the game                                                        |
| Sweetheart ★  | Any one player (Storyteller picks; usually a Townsfolk, may be evil) when the Sweetheart dies                                                                    | Rest of the game                                                        |
| Philosopher   | The in-play holder of the character the Philosopher chose                                                                                                        | While the Philosopher's ability works                                   |

### 1.4 False information: the Vortox ⚠

While the Vortox's ability works, **every Townsfolk ability that gives information gives false information**, "Even if they are drunk or poisoned, it must be false". It doesn't affect info from character or alignment changes (being told "You are…") or rules explanations. A Barista-sober player still gets true info. **Each dusk, if no-one was executed today, evil wins** (exiles don't count).

The app: for Townsfolk info under the Vortox, the true answer is shown as _not allowed_ and every other answer is allowed.

### 1.5 Madness ★

"Mad" means trying to convince the group you are that character. The Storyteller judges it; the app only reminds. A mad player who isn't trying "might be executed": the Storyteller may execute them, and this counts as the day's one execution (and ends the day if before the normal execution). The **Mutant** can even be executed at night for madness (Mutant page); that doesn't use the next day's execution.

### 1.6 More than one Demon

The Pit-Hag can create extra Demons. **Good wins only when every Demon is dead** ("all Demons must die for good to win", Pit-Hag page). The Flowergirl detects any Demon voting, dead ones too.

If the Pit-Hag turns the only Demon into a non-Demon, there is no living Demon, so good wins (app reading of the general rule; flagged for playtesting). ⚠

### 1.7 Character changes at night

Anyone whose character changes at night is told straight away: "YOU ARE" and the new token (Snake Charmer, Pit-Hag, Fang Gu, Barber). The app adds a "New character" step right after the step that caused it. Tor keeps the new token hidden.

- [Abilities](https://wiki.bloodontheclocktower.com/Abilities) and the [Barber](https://wiki.bloodontheclocktower.com/Barber) ⚠ A new character starts fresh. Give starting information that night after the change. A newly created Clockmaker still gets a number.
- [Philosopher](https://wiki.bloodontheclocktower.com/Philosopher) ⚠ The drunkenness follows the chosen character even if it enters play later or moves in a swap.
- [Pit-Hag](https://wiki.bloodontheclocktower.com/Pit-Hag) ⚠ After making a Demon, resolve each discretionary death before asking for the next. Check [succession](https://wiki.bloodontheclocktower.com/Scarlet_Woman), apparent deaths, working [Twins](https://wiki.bloodontheclocktower.com/Evil_Twin) and the [two-player win](https://wiki.bloodontheclocktower.com/Rules_Explanation) after each one. Stop at a win even if further choices were entered earlier. This follows the ordered deaths convention in the [community guide](https://cfailde.github.io/BotC-guide/BotC%20Guide.html). A Sweetheart death still needs the Storyteller's choice of whom to make drunk.

---

### Interaction rulings checked in the [character audit](SECTS_AND_VIOLETS_AUDIT.md)

- [Barber](https://wiki.bloodontheclocktower.com/Barber) and [Abilities](https://wiki.bloodontheclocktower.com/Abilities) ⚠ Check the ability at death. Later drunkenness, sobering up, or moving the Barber token cannot change that result. Each qualifying death gets one optional swap. With several living Demons, ★ choose one privately. Check the ban on selecting another Demon after handback so the circle cannot reveal their seat. Under [Hindu](https://wiki.bloodontheclocktower.com/Hindu) an immediate reincarnation ends the old ability.
- ⚠ Apply [Monk and Soldier safety](RULES_TROUBLE_BREWING.md) to Demon poison and Vortox clues. If the [Fang Gu](https://wiki.bloodontheclocktower.com/Fang_Gu) itself cannot die, resolve the original attack without a transfer ([interaction notes](https://botc.me/character/fanggu)). App ruling for a later attempt — only a completed transfer uses the once-per-game jump, following the placement of the reminder in How to Run.
- ★ A [Spy](https://wiki.bloodontheclocktower.com/Spy) can count as an Outsider instead of a Minion. A [Recluse](https://wiki.bloodontheclocktower.com/Recluse) can count as a Minion instead of an Outsider. Check the final victim after protection and a Mayor redirection. Ask separately for a possible Fang Gu jump or Vigormortis effect. Normally use the actual type ([Spy interactions](https://botc.me/character/spy), [Recluse interactions](https://botc.me/character/recluse)). Never ask for an impaired registration ability.
- [Fang Gu](https://wiki.bloodontheclocktower.com/Fang_Gu) and [Vigormortis](https://wiki.bloodontheclocktower.com/Vigormortis) ⚠ A saved target triggers neither a jump nor a dead Minion’s effects. Pair each poison with its own killed Minion. Losing Minion status or returning to life ends that link. A change between Minion characters preserves it. Dead Townsfolk are eligible and Travellers are skipped. **App ruling** for [Matron](https://wiki.bloodontheclocktower.com/Matron) or character changes — keep the existing poison if still eligible, otherwise ★ choose again from the new nearest Townsfolk. The wiki sets eligibility and leaves the timing of this choice open.
- [Evil Twin](https://wiki.bloodontheclocktower.com/Evil_Twin), [Vigormortis](https://wiki.bloodontheclocktower.com/Vigormortis) and [Bone Collector](https://wiki.bloodontheclocktower.com/Bone_Collector) ⚠ **App ruling** — an explicitly retained or restored ability can still make execution of the good twin fatal. Ordinary dead Evil Twins have no ability. A Bone Collector visit to the Witch or the Vigormortis cannot restore a previous life’s neighbour poison. The Vigormortis must still be alive to sustain those old links. Death still breaks the requirement that both twins live.
- [Sage](https://wiki.bloodontheclocktower.com/Sage) ⚠ Track the actual attacker, including a [Barista](https://wiki.bloodontheclocktower.com/Barista) extra turn. For older games use the recorded choice when available, otherwise a single unambiguous Demon. A Pit-Hag death is separate.
- [Vortox](https://wiki.bloodontheclocktower.com/Vortox), [Oracle](https://wiki.bloodontheclocktower.com/Oracle), [Apprentice](https://wiki.bloodontheclocktower.com/Apprentice) ⚠ Zero dead still needs a wrong answer when false information is required. **App ruling** — apply the Townsfolk ability test to an Apprentice both day and night. The Barista’s guarantee of correct information overrides it. Apply the same test to both [Knaves](https://wiki.bloodontheclocktower.com/Knaves).
- [Cerenovus](https://wiki.bloodontheclocktower.com/Cerenovus) ⚠ Keep each Barista turn separately. Check the health of whoever actually used the ability, including an Apprentice. ★ Judge each player’s effort at the table.
- [Mathematician](https://wiki.bloodontheclocktower.com/Mathematician) ⚠ Count affected players once since dawn. A poisoned Snake Charmer missing a Demon behaves normally. Count actual compulsory false clues and a recorded [Savant](https://wiki.bloodontheclocktower.com/Savant) visit with two statements of the same truth value. Treat an attack stopped by a [Soldier](https://wiki.bloodontheclocktower.com/Soldier) as interference with the attacker. ★ The list is a prompt, including uncertain cases. Check statements, registrations and off-phone actions before giving a number.

### Sequence rulings from the [second pass](SECTS_AND_VIOLETS_SEQUENCES.md)

- [Bone Collector](https://wiki.bloodontheclocktower.com/Bone_Collector) and [Juggler](https://wiki.bloodontheclocktower.com/Juggler) ⚠ The dead Juggler can guess publicly before being chosen that night. Use that day's count while the restoration works. A [resurrection or a fresh character](https://wiki.bloodontheclocktower.com/Abilities) resets the first day and does not carry over the previous life's guesses. An ordinary bluff cannot become a real visit.
- [Philosopher](https://wiki.bloodontheclocktower.com/Philosopher) and [Barista](https://wiki.bloodontheclocktower.com/Barista) ⚠ A restored or doubled Philosopher may select the same ability again or a different one. **App ruling** for overlapping abilities, which the wiki does not spell out — keep one loan at a time. Offer a new choice before the borrowed turn. A new selection replaces its predecessor, releases previous holders and consumes the bonus. Declining with an ability from a prior night leaves that ability available twice under the Barista. Preserve the failed-choice ruling in §3 even after poison expires. An actual fresh selection can succeed. The Vortox and Barista information requirements still apply.
- [Savant](https://wiki.bloodontheclocktower.com/Savant), [Flowergirl](https://wiki.bloodontheclocktower.com/Flowergirl) and [Town Crier](https://wiki.bloodontheclocktower.com/Town_Crier) ⚠ Judge past-tense statements at the instant described. Preserve the character and side at nomination, vote or night choice. A repeated actor counts once for a statement about people. Count both uses for a statement about uses. Exclude the Storyteller's private decisions. A ballot with no recorded hands is insufficient evidence for a vote suggestion.
- [Witch](https://wiki.bloodontheclocktower.com/Witch) ⚠ Keep curses with their individual casters. At three living players the current curse ends immediately. A resurrection cannot restore it. **App ruling** — if the living count later rises above three, offer a new choice next night. Count living Travellers here. A [Zombuul](https://wiki.bloodontheclocktower.com/Zombuul) registering dead is excluded. Reduce the count on its first apparent death, never again on its real death. A [Virgin](https://wiki.bloodontheclocktower.com/Virgin) nomination still counts after a curse triggers. See the Trouble Brewing ruling.
- [Sage](https://wiki.bloodontheclocktower.com/Sage), [Barber](https://wiki.bloodontheclocktower.com/Barber) and [Pope](https://wiki.bloodontheclocktower.com/Pope) ⚠ Check the victim's ability when the attack lands. A token added afterward grants no retrospective clue. A second death needs its own trigger. Keep separate turns for duplicates when swapping one copy.
- [Travellers](https://wiki.bloodontheclocktower.com/Travellers), [Pit-Hag](https://wiki.bloodontheclocktower.com/Pit-Hag), [Barber](https://wiki.bloodontheclocktower.com/Barber) and [Snake Charmer](https://wiki.bloodontheclocktower.com/Snake_Charmer) ⚠ Normally keep Travellers and regular characters separate. Ask for a different Pit-Hag choice or mixed Barber pair without revealing whether a token was available. ★ The official optional experiment requires an explicit private override here. **App ruling** for an Apprentice finding a Demon — privately keep the characters or allow the experimental swap. Asking them to choose again could identify the Demon. Use the actual teams even for a good Demon or evil Snake Charmer. Announce changed Traveller identities separately at the table.
- [Clockmaker](https://wiki.bloodontheclocktower.com/Clockmaker) ⚠ Measure both directions and include every seat. **App ruling** following the [community interaction guide](https://cfailde.github.io/test-pwa/) for multiple Demons — take the shortest distance from any living Demon to any Minion, including dead Minions. If no Demon lives, use the dead Demons. The official character page describes the single-Demon case.

### Multiple Twins and interrupted visits

- [Evil Twin](https://wiki.bloodontheclocktower.com/Evil_Twin), [Apprentice](https://wiki.bloodontheclocktower.com/Apprentice) and [Cacklejack](https://wiki.bloodontheclocktower.com/Cacklejack) ⚠ An ability belongs to its holder. ★ Choose an opposite-team partner for each, including a good holder created at night. The Apprentice keeps the Traveller token. Never disclose a second pair to the first. With [Tor](https://wiki.bloodontheclocktower.com/Tor), show each player only the other player's identity, one at a time. Credit only the ability holder with waking for their own power.
- **App ruling for multiple pairs.** The wiki describes one pair. Apply the same conditions independently, even if two holders share a partner. Each working pair with both members alive blocks good. Check for execution of its good member while the ability works, including a survived execution. The app also applies the execution trigger to a dead nominee because the ability requires an execution and does not require another death. [Exile](https://wiki.bloodontheclocktower.com/Travellers) never counts. Losing or suppressing one ability does not suppress another. A dead Minion retaining the ability through the [Vigormortis](https://wiki.bloodontheclocktower.com/Vigormortis) or a [Bone Collector](https://wiki.bloodontheclocktower.com/Bone_Collector) restoration can still make the execution fatal.
- [Barber](https://wiki.bloodontheclocktower.com/Barber) and [Pit-Hag](https://wiki.bloodontheclocktower.com/Pit-Hag) ⚠ After a transfer, get the new holder's own partner choice and introduction, even if the old holder already met someone tonight. A [new character](https://wiki.bloodontheclocktower.com/Abilities) starts fresh. **App ruling for duplicate tokens** — the Barber already treats both sides of a confirmed exchange as fresh assignments. If both tokens are Evil Twins, ask for both partners before confirming, even when the Storyteller keeps the same partnerships. If a [Traveller leaves](https://wiki.bloodontheclocktower.com/Travellers) the circle, discard their link. **App ruling** — if the holder remains without an opposing partner, request a replacement at the next private night opportunity, as for a team change. Remove the old pair's win effects immediately. Never guess a missing partner in an older game.
- [Witch](https://wiki.bloodontheclocktower.com/Witch) ⚠ A living Traveller leaving can also cause the drop to three. Remove existing curses then. A dead Traveller leaving does not reduce the number alive.
- [Sage](https://wiki.bloodontheclocktower.com/Sage), [Barber](https://wiki.bloodontheclocktower.com/Barber) and [abilities on death](https://wiki.bloodontheclocktower.com/Abilities) ⚠ The Barber can move the ability away between the attack and the scheduled visit. The sources do not settle this precise order. **Table decision** — before confirming the swap, privately flag the pending clue and the attacker if recorded. ★ The Storyteller can give the original player the clue in person then. Respect information restrictions, including the Vortox. Do not create a visit for the new holder or record a clue the app did not deliver. No reminder if a visit already finished.
- [Barber](https://wiki.bloodontheclocktower.com/Barber) and [Pit-Hag](https://wiki.bloodontheclocktower.com/Pit-Hag) ⚠ Preview each player's resulting team and character, excluding borrowed powers held by the previous player. On an extended sheet, protect a new [Lunatic](https://wiki.bloodontheclocktower.com/Lunatic) as described in [Bad Moon Rising](RULES_BAD_MOON_RISING.md#16-the-lunatic-). If a [Drunk](https://wiki.bloodontheclocktower.com/Drunk) has no recorded Townsfolk token after a change, ★ choose one privately before showing anything.
- [Tor](https://wiki.bloodontheclocktower.com/Tor) and [Hindu](https://wiki.bloodontheclocktower.com/Hindu) ⚠ Resolve deaths in order. Finish the first player's old identity, secret return and introduction before the next identity. Under Tor, keep a new Demon secret even after succession, a jump or a swap. See [the shared rules](RULES_TROUBLE_BREWING.md#fabled-and-loric-storyteller-characters).

## 2. Setup

- Counts as Trouble Brewing (§1.1 there).
- **Fang Gu** [+1 Outsider]: one more Outsider, one fewer Townsfolk.
- **Vigormortis** [−1 Outsider]: one fewer Outsider, one more Townsfolk; "If there are no Outsider tokens to remove, do not add a Townsfolk token."
  - ★ Mixed sheets with a zero base. The [Vigormortis](https://wiki.bloodontheclocktower.com/Vigormortis) cannot remove a token from an empty pile. If the [Baron](https://wiki.bloodontheclocktower.com/Baron), [Godfather](https://wiki.bloodontheclocktower.com/Godfather) or [Sentinel](https://wiki.bloodontheclocktower.com/Sentinel) adds Outsiders, the [community interaction guide](https://cfailde.github.io/BotC-guide/BotC%20Guide.html) describes counting the changes together or applying the reduction first. This is a table convention. Agree the convention without disclosing the bag. With a Baron at 7, reducing after additions leaves 1 and reducing first leaves 2. The app previews the combined change first and allows both orders, independently of token or seat order. At 8 the base already has 1, so both orders leave 2.
- **Evil Twin** ★: choose any **good** player as the Good Twin (Twin reminder).

---

## 3. Characters

### Townsfolk

- **Clockmaker** (night 1): steps from the Demon to its nearest Minion, either direction (adjacent = 1). Evil Travellers are not Minions.
- **Dreamer** (each night): chooses a player (not themself, not a Traveller). Shown 1 good and 1 evil character, one of which is correct. Based on the character's **type**: a Townsfolk/Outsider is shown with any Minion/Demon token, and vice versa. A Philosopher who gained an ability still shows as the **Philosopher**. Under the Vortox, neither token is correct.
  - ★ A functioning [Spy](https://wiki.bloodontheclocktower.com/Spy) can supply the good half of a [Dreamer](https://wiki.bloodontheclocktower.com/Dreamer) pair via registration. A functioning [Recluse](https://wiki.bloodontheclocktower.com/Recluse) can supply the evil half. Choose for this check alone. The player sees only the two tokens. Keep the actual character out of a compulsory false pair, including under the [Vortox](https://wiki.bloodontheclocktower.com/Vortox). Follow the Barista’s true-information exception above.
- **Snake Charmer** (each night) ⚠: chooses an alive player. If it's the Demon (and the Snake Charmer's ability works): they swap characters and alignments (1.1), and the new Snake Charmer is poisoned for the rest of the game. Choosing themself or a non-Demon does nothing.
- **Mathematician** (each night) ★: how many players' abilities worked abnormally since dawn because of another character's ability. Doesn't count their own; counts poisoned or drunk players only when their ability actually went wrong. The app lists likely cases (info given that differs from the truth, actions that failed); you decide.
- **Flowergirl** (night*) ⚠: whether a Demon voted today, on any nomination, whether or not anyone was executed. Any Demon counts, dead ones too. It goes by who the Demon was when they voted: if the Demon changes players after voting but before the Flowergirl wakes, she still detects the original Demon (the page says so). Exile votes don't count. Worked out from the votes recorded on the Day screen; can also be marked by hand.
- **Town Crier** (night*) ⚠: whether a Minion nominated today. Calling for an exile doesn't count. Goes by their character when they nominated, whatever their alignment, so a good Minion counts and an evil Townsfolk doesn't (app reading: the page doesn't cover it). Worked out from the nominations recorded on the Day screen; can also be marked by hand.
- **Oracle** (night*): how many dead players are evil (any evil, including evil Travellers and turned players).
- **Savant** (day) ⚠: may visit you privately each day; you tell them 2 things, 1 true and 1 false. Drunk or poisoned: maybe 2 true or 2 false. The Vortox: 2 false, even if drunk or poisoned (the Vortox page's Savant example). Sober & healthy from the Barista: 1 of each, even with the Vortox. "Give information similar to what Townsfolk abilities would provide"; avoid naming the Demon outright. See §6 for how the app suggests statements.
- **Seamstress** (once, at night): may choose 2 players (not themself; alive, dead or Travellers): whether they're the same alignment. Optional each night; used up once used.
- **Philosopher** (once, at night) ⚠: may choose a good character: gains that ability (acts at that character's time from now on, the same night if that comes later; a first-night-only ability gained later is used straight away; an ability with nothing to do at night, like the Savant, has no slot on the night sheet, so they don't wake for it). If that character is in play, its holder is drunk while the Philosopher's ability works. The Philosopher still registers as the Philosopher. The app offers the script's good characters (the icons on the sheet). Choosing while drunk or poisoned: they gain nothing but still wake as it (app choice: the page doesn't say; flagged for playtesting).
- **Artist** (once, by day): asks you any yes/no question privately; you answer Yes, No or I don't know.
- **Juggler** (first day, then that night) ⚠: guesses up to 5 player/character pairs publicly; that night learns how many were correct. The same player or character can come up more than once (the page has someone guess the same player as 2 characters, and another player as one of those same characters). Correct as of when guessed. If they guessed while drunk/poisoned but are sober at night, the info is true. "1st day" is their first day as the Juggler: a Juggler who didn't guess on it can't guess later, and someone who becomes the Juggler guesses the day after. A dead Juggler normally gets no clue. See the Bone Collector exception in the sequence rulings above. Someone bluffing can go through the motions (the page suggests the Storyteller pretends to move tokens to help): the app records it as a fake-out, nothing comes of it, and it looks the same on screen.
- **Sage** (night*): if killed by a **Demon attack**, wakes and is shown 2 players, one of which is the Demon that killed them. Execution or a Pit-Hag death doesn't trigger it.

### Outsiders

- **Sweetheart** ★: when they die (any way), you choose 1 player to be drunk from now on, straight away.
- **Klutz** ⚠: when they learn they died, they must publicly choose 1 alive player. If that player is evil, the game ends and evil wins ("In the strange situation where the Klutz is evil and chooses an evil player, then the game ends and the good team wins instead"). Choosing a good player: the game goes on. ★ Check the chosen player's registration. The [Recluse](https://wiki.bloodontheclocktower.com/Recluse) may count as evil and the [Spy](https://wiki.bloodontheclocktower.com/Spy) may count as good. Usually use their real team rather than deciding the game by misregistration ([interaction examples](https://botc.me/character/klutz)). Never change the actual team that loses. A drunk or poisoned [Klutz](https://wiki.bloodontheclocktower.com/Klutz) has no effect. Vortox misinformation does not apply to this choice.
- **Barber** ★: if they died today or tonight, that night the Demon may choose 2 players (not another Demon; may include themself; alive or dead) to swap characters. Alignments stay; each is told their new character. A player swapped into the Drunk thinks they're the old Drunk's Townsfolk (app choice).
- **Mutant** ★: if mad about being an Outsider, you may execute them, any time (1.5).

### Minions

- **Witch** (each night): chooses a player; if they nominate tomorrow, they die immediately (nominations carry on). Loses the ability when just 3 players live. Calling for an exile isn't a nomination.
- **Cerenovus** (each night): chooses a player and a good character (Townsfolk or Outsider on the script): that player must be mad they're that character tomorrow, or might be executed (1.5). Dead players can be chosen.
- **Pit-Hag** (night*) ★: chooses a player and a character; if that character isn't in play, the player becomes it (alignment unchanged) and is told. If a Demon is made, deaths tonight are arbitrary: you choose who else dies or is protected (these count as Pit-Hag attacks, not the Demon's, so the Sage doesn't wake).
- **Evil Twin** ⚠: on night 1 the twins learn each other (the Evil Twin learns the good twin's character; the good twin learns the Evil Twin). For a [shared meeting](https://wiki.bloodontheclocktower.com/Evil_Twin#How_to_Run), wake both together, let them make eye contact, show each the other’s character and put them back to sleep. The app shows the pair’s tokens together. A Drunk twin's real token (the Drunk) is shown, as the rules say. While both live, good can't win (including the Mayor's and Klutz's good wins). If the **good-aligned** twin is executed, evil wins. The execution condition needs the ability to work at execution. Both players must be alive for the separate block on good winning. [Evil Twin](https://wiki.bloodontheclocktower.com/Evil_Twin) ⚠ When a new player gets the ability, pick an opposing partner and arrange a private meeting. If the pair end up on the same side, choose a new partner at night and introduce them. A good holder of the Evil Twin token needs an evil partner.

### Demons

All: each night* choose a player: they die. Choosing a dead player does nothing; choosing themself kills themself (no starpass in S&V).

- **Fang Gu** [+1 Outsider] ⚠: the first time it kills an Outsider (that would die), the Fang Gu dies instead and that Outsider becomes an evil Fang Gu (told "You are" Fang Gu + thumbs down). Only once per game. The new Fang Gu counts as the Demon.
  - With [Spirit of Ivory](RULES_TROUBLE_BREWING.md#fabled-and-loric-storyteller-characters) at its limit, resolve a normal attack on a good Outsider and keep the jump available.
- **Vigormortis** [−1 Outsider] ★: a Minion it kills dies but keeps their ability, and one neighbouring Townsfolk is poisoned (1.3).
- **No Dashii**: its 2 Townsfolk neighbours are poisoned (1.3).
- **Vortox** ⚠: Townsfolk info is false; no execution in a day means evil wins at dusk (1.4).

### Travellers (S&V set)

- **Barista** ★ (each night): you choose a player and either make them sober, healthy and give them true info until dusk (1.2), or make their ability work twice. They're told which. Works twice ⚠: a player whose ability acts at night is woken, acts, goes back to sleep, then is woken and acts again ("wake them, let them act, put them to sleep, then wake them again"); the app adds the second step straight after the first, for anyone whose turn comes after the Barista's. By day, a once-per-game ability works twice (1.2).
- [Barista](https://wiki.bloodontheclocktower.com/Barista). The Storyteller may choose a dead player. Give each recipient their own message, even if a character change created another Barista. True information ignores a red herring and misleading Spy or Recluse registration. The [Goon](https://wiki.bloodontheclocktower.com/Goon) can still change sides when first chosen, but cannot make a protected chooser drunk.
- [Harlot](https://wiki.bloodontheclocktower.com/Harlot) and [impairment](https://wiki.bloodontheclocktower.com/States). A drunk or poisoned choice has no effect on the target. Leave them asleep, give no character token and cause no deaths.
- **Harlot** ★ (night*): chooses a living player. That player is woken and shown "This character selected you" and the Harlot token (never who the Harlot is), and agrees or not. If they agree, the Harlot learns their character, and you may have both die. Avoid ending the game just because the Demon agreed to reveal. Resolve the target before the Harlot as in [linked deaths](RULES_BAD_MOON_RISING.md#13-resurrection). The app hands the phone to the chosen player to answer (or you can mark their nod or shake).
- **[Butcher](https://wiki.bloodontheclocktower.com/Butcher#How_to_Run)** ⚠ (every script): immediately after the first execution, even if the player survived, a working Butcher may make one extra nomination. An exile or a nomination alone doesn't count. They may choose someone already nominated today. Start the vote afresh at the normal threshold, ignoring earlier tallies. Only a successful vote leads to a second execution. Show the private reminder just above End the day and keep the execution action available for that vote. Once the nomination is recorded, remind the Storyteller about its outcome instead. The second execution closes the opportunity.
- **Bone Collector** (once, night*) ⚠: may choose a dead player: they regain their ability until dusk, or until the Bone Collector dies (1.2). They wake at their usual time if it acts at night and that's still to come tonight; what they "start knowing" they learn again, straight after the Bone Collector (app choice: there's no slot for it later in the night). A day ability (the Slayer's) can be used, even if it was used before.
- **Deviant** (day): if they were funny today, they can't die by exile.

---

## 4. Win checks added for S&V

- **Good**: every Demon is dead, unless both Twins live (Evil Twin's ability working).
- **Evil**: a good-aligned Twin is executed (Evil Twin's ability working).
- **Evil**: at dusk, nobody was executed today and the Vortox's ability works.
- **Klutz**: as 3 above.
- Plus Trouble Brewing's: 2 alive (not counting Travellers) → evil.

---

## 5. How the app runs it

- **Info answers**: sober and healthy, the truth is marked ✓. Drunk or poisoned: the truth is shown "for reference only" with a few believable false answers suggested (dashed). The Vortox: the truth is greyed out and can't be picked. Nothing is ever pre-selected.
- **Night steps added automatically**: "New character" (with "You are good/evil") after any step that changed someone's character; "Chosen by the Cerenovus" after the Cerenovus; "Chosen by the Barista" after the Barista; the Demon's Barber step after a Barber death.
- **Pit-Hag makes a Demon**: at the Pit-Hag step you pick who else dies (one at a time, or nobody), and at each Demon's step you decide whether its kill happens.
- **Mathematician** ★: the app lists likely cases (impaired players who acted since dawn, Vortox info, survived attacks) and suggests that count; you decide.
- **Nominations**: recorded as they happen on the Day screen once the day has moved on to nominations, on any script with a Flowergirl or Town Crier (whoever's in play, so the button gives nothing away). Tap who nominated, who they nominated, then each hand that goes up. It's all public, so it works with the grimoire hidden. It works out what the Flowergirl and Town Crier learn, greys out what isn't allowed, keeps count of ghost votes and who's on the block, and sets off the Witch's curse. The living nominate once a day, the Butcher again after the first execution; anyone but a Traveller can be nominated once a day; a dead player has one vote left in the game. How many votes are needed goes by who's alive at the vote. The night step says what was recorded, and warns if it can't be sure (no votes on a nomination, nothing recorded at all). Recording is optional: the Flowergirl and Town Crier's answers can be marked by hand instead.
- **Day screen, always in reach**: Savant visit and Juggler guesses, in both parts of the day, whatever's in play and with the grimoire hidden or not. They always ask who's using them first, on the circle, so anyone can be bluffing and the screen gives nothing away.
- **Juggler guesses**: every guess saves as it's tapped. Public, so only names and the guessed tokens are shown, never whether a guess is right or who's really the Juggler. The real count comes up at night.
- **Artist**: no tool of their own. The note in Things to watch says how to answer (truthfully; false under the Vortox; your call if drunk or poisoned), and tapping them marks their question as used.
- **Also on the Day screen**: Witch curse, Klutz choice, Deviant at exile, Butcher's second execution, Vortox dusk win.
- **Choosing someone who died tonight**: the phone shows a player the circle as it was at dusk, since deaths are only declared at dawn. If an ability that needs a living player (Snake Charmer, Harlot) or a dead one (Bone Collector) picks someone who changed earlier tonight, they choose again (BMR rules 1.3a).
- **Madness** (Cerenovus, Mutant): reminders only. To execute a mad player, use Execution (it counts as the day's execution). It's on offer before nominations start too, since breaking madness can happen any time.

Scenario tests: `src/engine/characters/snv/snv.test.ts` (every ⚠ above), `src/engine/characters/travellers/travellers.test.ts` (the Travellers), `src/engine/day/savant.test.ts` and `src/engine/day/nominations.test.ts`.

---

## 6. The Savant's statements

What's out there: the [Savant Generator](https://savant.thegrim.gg/) shows 2 random prompts with blanks ("The longest contiguous chain of good/evil players is [Number]"), each with a button for another, and lists like GrayPockets' and Vati's collect more. All of them leave you to fill in the blanks and check the grimoire yourself, and nothing stops a bad one. The app knows the grimoire, so it can do that part: every statement comes filled in, already checked as true or false, as of the moment it's shown.

How the tool works: 2 statements are ready as soon as it opens, and another comes at a tap. "All the ideas" lists everything by topic, or about one player, so the false one can be aimed at the story evil is telling. Any statement can be reworded, or written from scratch, and "In the room" has starting points only the Storyteller can judge (who's wearing what). What was told stays on show on later days, and isn't suggested again. They can be read out, or the phone handed over to show them with no marks and in random order.

Which statements, and why:

- **How strong**: gentle on days 1 and 2, medium on days 3 and 4, strong from day 5 (you can always switch): "give them reasons to talk to others" early, narrowing worlds in the middle, "give them the good stuff" late (u/No_Song_4022).
- **Topics**, following the community's lists: characters (especially quiet ones, like "One of X/Y/Z is the Mutant", "Exactly X of Sage, Snake Charmer and Mutant are in play", and groups like "roles that learn numbers"), seating (longest line of Townsfolk, Minions together, who the Demon sits next to), good and evil ("Exactly 1 of X/Y/Z is evil", "more evil among X/Y/Z than A/B/C"), last night, yesterday's votes (from the recorded nominations), and the story so far.
- **Left out on purpose** (`savant.test.ts` checks these):
  - Anything about the Outsider count: on S&V it gives away the Demon's type, and can rule out the Vortox (u/No_Song_4022, Vati).
  - Naming the Demon outright (wiki), including "X is evil" about the Demon. "One of X/Y/Z is the Demon" is allowed, as a strong one.
  - What another character "would get", like "A Chef would get 1": confusing with the Vortox around (u/No_Song_4022).
  - Demon bluffs: evil can bluff anything (u/No_Song_4022).
  - What another character in play already learns: a Demon voting if the Flowergirl's in play, a Minion nominating if the Town Crier is, dead evil players if the Oracle is (u/No_Song_4022).
  - How many evil players are alive: anyone can work that out at the start of the game. Replaced with statements about the dead, from day 2.
  - Their own character.
- **Reading the grimoire**: seating is everyone in the circle, the dead and Travellers too. Alignment and character are as they are now. "Started as" goes by the first character recorded. The Demon's neighbours go by the living Demon.
- **Wrong numbers** are next to the right one, and always possible (the longest line of N Townsfolk can't be shorter than they could sit).

---

### Cross-script timing

- [Philosopher](https://wiki.bloodontheclocktower.com/Philosopher) and [Lunatic](https://wiki.bloodontheclocktower.com/Lunatic) ⚠ Following the [community guide](https://cfailde.github.io/BotC-guide/BotC%20Guide.html), introduce a successful borrower as the Lunatic. A real Lunatic keeps making pretend choices while drunk. Send the actual Demon only working choices. ★ Choose a Demon from the current public sheet privately. Our app uses that token for their pretend turns and keeps the Philosopher’s character and alignment intact. On night one include them in the ordinary introduction, later give each living Demon a separate handoff. A failed gain sends nothing. End that pretence once healthy. Tor suppresses role reveals. See [borrowed Lunatic checks](../src/engine/characters/snv/borrowedLunatic.test.ts).
- **Circular effects ⚠** The [community guide](https://cfailde.github.io/BotC-guide/BotC%20Guide.html) treats players in an endless drunkenness loop as impaired. The app applies this convention to mixed poison and drunkenness too. Example with [Matron](https://wiki.bloodontheclocktower.com/Matron), [No Dashii](https://wiki.bloodontheclocktower.com/No_Dashii), [Sailor](https://wiki.bloodontheclocktower.com/Sailor) and [Courtier](https://wiki.bloodontheclocktower.com/Courtier). A seat swap moves the Sailor into the No Dashii’s poison, the Sailor was making the Courtier drunk, and the Courtier was making the Demon drunk. Keep only the three participants impaired. The Demon’s other neighbour stays healthy unless affected separately. Recheck when seats, abilities or durations change.

- [Flowergirl](https://wiki.bloodontheclocktower.com/Flowergirl) and [Town Crier](https://wiki.bloodontheclocktower.com/Town_Crier) ⚠ Retain the nominator at nomination and voter roles and teams at the start of the count, including through corrections. Apply the [shared Traveller timing](RULES_TROUBLE_BREWING.md) even if a new arrival changes the next minimum or voting restrictions.
- The [Mathematician](https://wiki.bloodontheclocktower.com/Mathematician) and [Lunatic](https://wiki.bloodontheclocktower.com/Lunatic) jinx applies to a pretend Pukka on night one too. Compare the actual choices even if protection changed who died. With several attacks the app suggests a Lunatic once if any target was outside the real Demons’ combined choices. ★ Adjudicate unusual interference. A changed role after the choice cannot move the hint to a different player.
- A [Pit-Hag](https://wiki.bloodontheclocktower.com/Pit-Hag) or [Barber](https://wiki.bloodontheclocktower.com/Barber) can give a player a starting ability they previously had. Ask for fresh information as on [resurrection](RULES_BAD_MOON_RISING.md#13-resurrection). A first [Clockmaker](https://wiki.bloodontheclocktower.com/Clockmaker) clue earlier that same night does not satisfy a new holder’s starting visit. Keep previously delivered clues in history.
- When a [Pit-Hag](https://wiki.bloodontheclocktower.com/Pit-Hag) creates the [Drunk](https://wiki.bloodontheclocktower.com/Drunk), ★ choose their apparent Townsfolk privately. If they were that Townsfolk, keep them asleep for the change and skip a second starting clue. Keep their ordinary pretend turns. If the token changes, show only the apparent token and follow its usual starting visit. Tor still hides the reveal. The [community guide](https://cfailde.github.io/BotC-guide/BotC%20Guide.html) describes both approaches.
- The app carries the Drunk’s apparent token across a [Barber](https://wiki.bloodontheclocktower.com/Barber) swap. Apply the same timing as for the real token. Give a fresh pretend starting clue to the new holder. A recurring visit already taken tonight stays spent. Count duplicate tokens before the swap, independent of selection order. [Mixed sheet scenarios](../src/engine/setup/mixedSheets.test.ts).

## 7. Sources

- Savant statements: [How to Storytell Savant Better](https://www.reddit.com/r/BloodOnTheClocktower/comments/1tawvz6/how_to_storytell_savant_better/) by u/No_Song_4022 on Reddit; [Savant Best Practices](https://docs.google.com/document/d/1ZD-3KlEvUAm5i3ISwsDdSCkUF27a7HFD-U5y-bICgK0) by vaticidalprophet; [Savant Information](https://www.graypockets.com/Savant_Information) in the GrayPockets Almanac; the [Savant Generator](https://savant.thegrim.gg/) from TheGrim Discord; all found through [Bakery by the Clocktower](https://sites.google.com/view/bakerybytheclocktower/best-practices/savant-best-practices). The app's wording is its own.
- Official character pages on the wiki, "How to Run" and "Examples" sections: Vortox, Fang Gu, Snake Charmer, Pit-Hag, Evil Twin, No Dashii, Vigormortis, Philosopher, Barber, Sweetheart, Klutz, Mutant, Cerenovus, Witch, Mathematician, Dreamer, Clockmaker, Seamstress, Oracle, Sage, Savant, Juggler, Flowergirl, Town Crier, Artist, Barista, Harlot, Bone Collector: `https://wiki.bloodontheclocktower.com/<Name>`.
- Storyteller Advice (balancing, false info): <https://wiki.bloodontheclocktower.com/Storyteller_Advice>
- Ability text, reminders and night order: The Pandemonium Institute's `roles.json` and `nightsheet.json` (see the Trouble Brewing spec).
- Snake Charmer poison lasting the rest of the game: app choice following the official reminder (the poison is placed when the swap happens and the token isn't removed); flagged for playtesting.
