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

- A player **has an ability** while alive, and also when dead if: killed by the **Vigormortis** as a Minion ("Minions you kill keep their ability", while the Vigormortis lives), or chosen by the **Bone Collector** (until dusk).
- An ability **works** if the player has it and is sober and healthy.
- **Ongoing effects end when their source loses its ability**: dies, becomes drunk or poisoned, or changes character. (Philosopher: "If the Philosopher dies, the player made drunk by the Philosopher becomes sober … would also become sober if the Philosopher became drunk.") Exceptions, which last regardless:
  - **Sweetheart**: "1 player is drunk from now on" (it triggers on the Sweetheart's death).
  - **Snake Charmer** poison on the old Demon (it lasts the rest of the game, so the two can't simply swap back).
- **Barista** "Sober & Healthy" overrides any drunkenness, poison and the Vortox for that player until dusk ("is sober and healthy (even if they're also marked DRUNK or POISONED) and always gets true information").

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

Anyone whose character changes at night is told straight away: "YOU ARE" and the new token (Snake Charmer, Pit-Hag, Fang Gu, Barber). The app adds a "New character" step right after the step that caused it.

---

## 2. Setup

- Counts as Trouble Brewing (§1.1 there).
- **Fang Gu** [+1 Outsider]: one more Outsider, one fewer Townsfolk.
- **Vigormortis** [−1 Outsider]: one fewer Outsider, one more Townsfolk; "If there are no Outsider tokens to remove, do not add a Townsfolk token."
- **Evil Twin** ★: choose any **good** player as the Good Twin (Twin reminder).

---

## 3. Characters

### Townsfolk

- **Clockmaker** (night 1): steps from the Demon to its nearest Minion, either direction (adjacent = 1). Evil Travellers are not Minions.
- **Dreamer** (each night): chooses a player (not themself, not a Traveller). Shown 1 good and 1 evil character, one of which is correct. Based on the character's **type**: a Townsfolk/Outsider is shown with any Minion/Demon token, and vice versa. A Philosopher who gained an ability still shows as the **Philosopher**. Under the Vortox, neither token is correct.
- **Snake Charmer** (each night) ⚠: chooses an alive player. If it's the Demon (and the Snake Charmer's ability works): they swap characters and alignments (1.1), and the new Snake Charmer is poisoned for the rest of the game. Choosing themself or a non-Demon does nothing.
- **Mathematician** (each night) ★: how many players' abilities worked abnormally since dawn because of another character's ability. Doesn't count their own; counts poisoned or drunk players only when their ability actually went wrong. The app lists likely cases (info given that differs from the truth, actions that failed); you decide.
- **Flowergirl** (night*): whether a Demon voted today. You set it during the day ("A Demon voted"). Exile votes don't count.
- **Town Crier** (night*): whether a Minion nominated today. You set it during the day. Calling for an exile doesn't count.
- **Oracle** (night*): how many dead players are evil (any evil, including evil Travellers and turned players).
- **Savant** (day): may visit you privately each day; you tell them 2 things, 1 true and 1 false. Drunk or poisoned: maybe 2 true or 2 false. "Give information similar to what Townsfolk abilities would provide"; avoid naming the Demon outright.
- **Seamstress** (once, at night): may choose 2 players (not themself; alive, dead or Travellers): whether they're the same alignment. Optional each night; used up once used.
- **Philosopher** (once, at night) ⚠: may choose a good character: gains that ability (acts at that character's time from now on, the same night if that comes later; a first-night-only ability gained later is used straight away). If that character is in play, its holder is drunk while the Philosopher's ability works. The Philosopher still registers as the Philosopher. The app offers the script's good characters (the icons on the sheet). Choosing while drunk or poisoned: they gain nothing but still wake as it (app choice: the page doesn't say; flagged for playtesting).
- **Artist** (once, by day): asks you any yes/no question privately; you answer Yes, No or I don't know.
- **Juggler** (first day, then that night) ⚠: guesses up to 5 player/character pairs publicly; that night learns how many were correct. Correct as of when guessed. If they guessed while drunk/poisoned but are sober at night, the info is true.
- **Sage** (night*): if killed by a **Demon attack**, wakes and is shown 2 players, one of which is the Demon that killed them. Execution or a Pit-Hag death doesn't trigger it.

### Outsiders

- **Sweetheart** ★: when they die (any way), you choose 1 player to be drunk from now on, straight away.
- **Klutz** ⚠: when they learn they died, they must publicly choose 1 alive player. If that player is evil, the game ends and evil wins ("In the strange situation where the Klutz is evil and chooses an evil player, then the game ends and the good team wins instead"). Choosing a good player: the game goes on. Uses true alignment: the Vortox and No Dashii can't interfere; a drunk Klutz (Sweetheart, Philosopher) has no ability.
- **Barber** ★: if they died today or tonight, that night the Demon may choose 2 players (not another Demon; may include themself; alive or dead) to swap characters. Alignments stay; each is told their new character. A player swapped into the Drunk thinks they're the old Drunk's Townsfolk (app choice).
- **Mutant** ★: if mad about being an Outsider, you may execute them, any time (1.5).

### Minions

- **Witch** (each night): chooses a player; if they nominate tomorrow, they die immediately (nominations carry on). Loses the ability when just 3 players live. Calling for an exile isn't a nomination.
- **Cerenovus** (each night): chooses a player and a good character (Townsfolk or Outsider on the script): that player must be mad they're that character tomorrow, or might be executed (1.5). Dead players can be chosen.
- **Pit-Hag** (night*) ★: chooses a player and a character; if that character isn't in play, the player becomes it (alignment unchanged) and is told. If a Demon is made, deaths tonight are arbitrary: you choose who else dies or is protected (these count as Pit-Hag attacks, not the Demon's, so the Sage doesn't wake).
- **Evil Twin** ⚠: on night 1 the twins learn each other (the Evil Twin learns the good twin's character; the good twin learns the Evil Twin). They're woken together, so the app shows both on one screen; a Drunk twin's real token (the Drunk) is shown, as the rules say. While both live, good can't win (including the Mayor's and Klutz's good wins). If the **good-aligned** twin is executed, evil wins. Needs the Evil Twin alive with their ability working. "If both Twins are the same alignment, the Storyteller chooses a new Twin": change it in setup.

### Demons

All: each night* choose a player: they die. Choosing a dead player does nothing; choosing themself kills themself (no starpass in S&V).

- **Fang Gu** [+1 Outsider] ⚠: the first time it kills an Outsider (that would die), the Fang Gu dies instead and that Outsider becomes an evil Fang Gu (told "You are" Fang Gu + thumbs down). Only once per game. The new Fang Gu counts as the Demon.
- **Vigormortis** [−1 Outsider] ★: a Minion it kills dies but keeps their ability, and one neighbouring Townsfolk is poisoned (1.3).
- **No Dashii**: its 2 Townsfolk neighbours are poisoned (1.3).
- **Vortox** ⚠: Townsfolk info is false; no execution in a day means evil wins at dusk (1.4).

### Travellers (S&V set)

- **Barista** ★ (each night): you choose a player and either make them sober, healthy and give them true info until dusk (1.2), or make their ability work twice. They're told which.
- **Harlot** ★ (night*): chooses a living player; if that player agrees, the Harlot learns their character, and you may have both die.
- **Butcher** (day): after the day's first execution, may nominate again.
- **Bone Collector** (once, night*): may choose a dead player: they regain their ability until dusk (they wake if it acts at night).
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
- **Day screen**: Flowergirl/Town Crier toggles, Savant statement generator, Artist, Juggler guesses, Witch curse, Klutz choice, Deviant at exile, Butcher's second execution, Vortox dusk win.
- **Madness** (Cerenovus, Mutant): reminders only. To execute a mad player, use Execution (it counts as the day's execution).

Scenario tests: `src/engine/characters/snv/snv.test.ts` (every ⚠ above) and `src/engine/day/savant.test.ts`.

---

## 6. Sources

- Official character pages on the wiki, "How to Run" and "Examples" sections: Vortox, Fang Gu, Snake Charmer, Pit-Hag, Evil Twin, No Dashii, Vigormortis, Philosopher, Barber, Sweetheart, Klutz, Mutant, Cerenovus, Witch, Mathematician, Dreamer, Clockmaker, Seamstress, Oracle, Sage, Savant, Juggler, Flowergirl, Town Crier, Artist, Barista, Harlot, Bone Collector: `https://wiki.bloodontheclocktower.com/<Name>`.
- Storyteller Advice (balancing, false info): <https://wiki.bloodontheclocktower.com/Storyteller_Advice>
- Ability text, reminders and night order: The Pandemonium Institute's `roles.json` and `nightsheet.json` (see the Trouble Brewing spec).
- Snake Charmer poison lasting the rest of the game: app choice following the official reminder (the poison is placed when the swap happens and the token isn't removed); flagged for playtesting.
