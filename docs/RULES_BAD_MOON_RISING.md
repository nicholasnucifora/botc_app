# Bad Moon Rising — Rules Reference (engine spec)

The spec the app is built and tested against for Bad Moon Rising (BMR). General rules are as in [RULES_TROUBLE_BREWING.md](RULES_TROUBLE_BREWING.md), and the shared machinery (abilities ending with their source, alignment separate from character, false-info suggestions) as in [RULES_SECTS_AND_VIOLETS.md](RULES_SECTS_AND_VIOLETS.md). Every rule traces to the character's page on the official wiki (`https://wiki.bloodontheclocktower.com/<Name>`).

**Legend:** ★ Storyteller's choice: the app asks, never decides. ⚠ Easy to get wrong: needs a test.

---

See the [character checklist and repeatable test plan](BAD_MOON_RISING_AUDIT.md) for the dedicated rules pass.

## 1. What BMR changes in the engine

### 1.1 Protection from death ⚠

Many characters stop a death. When anything would kill a player, the app checks, in this order:

| Protection                                | Stops                                                                                                                                                | Source           |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| **Assassin**                              | Nothing stops it: "they die, even if for some reason they could not" (Fool, Tea Lady, Innkeeper, Sailor, Goon named)                                 | Assassin         |
| **Innkeeper** "Safe"                      | Any death **tonight** (not by day)                                                                                                                   | Innkeeper        |
| **Tea Lady**                              | Any death (including execution) of either alive neighbour, while both her alive neighbours are good (dead neighbours skipped; checked at the moment) | Tea Lady         |
| **Sailor**                                | Any death (including execution) of the Sailor while sober                                                                                            | Sailor           |
| **Devil's Advocate** "Survives Execution" | Execution only                                                                                                                                       | Devil's Advocate |
| **Pacifist** ★                            | Execution of a good player: the Storyteller decides whether they die                                                                                 | Pacifist         |
| **Fool**                                  | The first death of the Fool, any cause; then "No Ability". A drunk or poisoned Fool dies                                                             | Fool             |
| Monk, Soldier (TB)                        | The Demon only                                                                                                                                       | TB               |

A protected execution **still counts as the day's execution** ("executed but remains alive"; announce it without saying why).

**Attack order ⚠** The [Shabaloth](https://wiki.bloodontheclocktower.com/Shabaloth) and a charged [Po](https://wiki.bloodontheclocktower.com/Po) choose one player at a time. Keep their order even if it differs from seating order. A protected neighbour attacked before the [Tea Lady](https://wiki.bloodontheclocktower.com/Tea_Lady) survives even if she dies next. Killing her first removes that protection. Killing an evil neighbour first can switch protection on. Recheck the [Innkeeper](https://wiki.bloodontheclocktower.com/Innkeeper) too. Their safety and drunkenness both end on their [death](https://wiki.bloodontheclocktower.com/Abilities), so a previously drunk Fool can have their own save again. A working [Goon](https://wiki.bloodontheclocktower.com/Goon) chosen first that night can stop that hit and later hits without undoing earlier deaths.

An [Innkeeper](https://wiki.bloodontheclocktower.com/Innkeeper) made drunk by their own choice stays drunk until dusk and protects neither target. On execution, ask whether the [Pacifist](https://wiki.bloodontheclocktower.com/Pacifist) saves an eligible [Fool](https://wiki.bloodontheclocktower.com/Fool) before spending the Fool’s own protection. Keep the actual save in the private review.

**Tea Lady and mixed registrations ⚠** Recheck the [Tea Lady’s](https://wiki.bloodontheclocktower.com/Tea_Lady) living neighbours at each threatened death. A working [Spy](https://wiki.bloodontheclocktower.com/Spy) can register as good and a working [Recluse](https://wiki.bloodontheclocktower.com/Recluse) as evil. ★ Ask privately whether both count as good only if that changes survival or saves a Fool’s ability. Check separately for each Tea Lady, redirected attack and later victim. A save precedes a Mayor redirect, a Fang Gu transfer and the Saint’s loss. It cannot cancel an execution itself. Keep the registration separate from actual alignment and later checks.

### 1.2 The Zombuul's first death ⚠

The first time the Zombuul would normally die, they **stay alive but register as dead**: announced as dead, no shroud in the Grimoire, they lose their vote after using it once, they can't nominate. They still attack. The second death is real. A drunk or poisoned Zombuul that dies, dies for real. The Zombuul only wakes if **nobody died today** (an execution of a dead player isn't a death; the Zombuul's own first "death" is).

**Assassin and Zombuul ⚠** A working [Assassin](https://wiki.bloodontheclocktower.com/Assassin#How_to_Run) bypasses the [Zombuul’s ordinary survival](https://wiki.bloodontheclocktower.com/Zombuul#Summary), even on the first hit. The official rules describe the override in general. The community [Clocktower Compendium](https://botc.me/character/zombuul) addresses this pair explicitly. An already drunk or poisoned Assassin spends the use without killing. A kill at night cannot trigger the [Mastermind](https://wiki.bloodontheclocktower.com/Mastermind). If a later execution really kills a previously shrouded Demon and starts the extra day, remove the private ALIVE label immediately.

The [Zombuul](https://wiki.bloodontheclocktower.com/Zombuul) still counts for the end of the game. Skip it when finding living neighbours for the Tea Lady or Empath. A Moonchild or Klutz needs a visibly living choice. Only wake the Chambermaid if there are two other eligible players.

With a [Scarlet Woman on the sheet](RULES_TROUBLE_BREWING.md#45-scarlet-woman-check-whenever-the-demon-dies), the first registered death can leave **two living Zombuuls**. Each has its own first death and its own turn. A day with an apparent death blocks both attacks. Executing someone already registering dead does not count again for the surviving Zombuul’s attack. We apply the night sheet at the time of the change. A [Harlot](https://wiki.bloodontheclocktower.com/Harlot) death before the Zombuul turn can leave two turns that night. A self-attack or a later [Assassin](https://wiki.bloodontheclocktower.com/Assassin) kill cannot reopen the turn. After an Assassin kill the original Zombuul is truly dead, so only the successor attacks on the next eligible night. Check the ordinary Demon win conditions against all actual living Demons. The [Mastermind](https://wiki.bloodontheclocktower.com/Mastermind#Examples) specifically requires an execution that would end the game.

**An apparently dead Zombuul loses its ability.** The [almanac](https://wiki.bloodontheclocktower.com/Zombuul#Summary) says to leave the public marker alone. For private checks, apply the [loss of ability](https://wiki.bloodontheclocktower.com/Abilities) immediately. Count a drunk or poisoned living Zombuul as alive for succession, the Mayor, the Witch, [Empath](https://wiki.bloodontheclocktower.com/Empath), [Tea Lady](https://wiki.bloodontheclocktower.com/Tea_Lady) and [Oracle](https://wiki.bloodontheclocktower.com/Oracle). Freeze the registration at the instant of death for that night's Undertaker and the surviving Zombuul. This follows the [community example for the Undertaker](https://cfailde.github.io/BotC-guide/BotC%20Guide.html#:~:text=The%20Zombuul%20is%20executed%20and%20now%20misregisters).

**New lives on a mixed sheet ⚠** A working [Zombuul](https://wiki.bloodontheclocktower.com/Zombuul) appearing dead is eligible for [Shabaloth](https://wiki.bloodontheclocktower.com/Shabaloth) regurgitation if chosen last night. While drunk or poisoned, that same player counts as alive to the Shabaloth. A return grants the first survival again, including after a real death. If hit again before dawn, announce only a net change to the public circle. Changing away from Zombuul and back also grants a fresh ability without publicly announcing a resurrection. See the [community guide on Zombuul registration and changes](https://cfailde.github.io/BotC-guide/BotC%20Guide.html#:~:text=Can%20the%20Zombuul%20misregistering%20as%20dead%20be%20resurrected).

### 1.3 Resurrection

The Professor and the Shabaloth bring players back. They regain their ability, even a used "once per game" one. At dawn, announce who is alive again (not why). Apply [the fresh ability rule](https://wiki.bloodontheclocktower.com/Abilities) when someone returns. A revived Grandmother learns a grandchild again. Use the latest choice for future deaths. The Fibbin's game-wide use remains spent.

[Professor](https://wiki.bloodontheclocktower.com/Professor) and [Shabaloth](https://wiki.bloodontheclocktower.com/Shabaloth) both give starting information immediately. A recurring turn happens only if its place on the night sheet is still ahead. The Shabaloth’s optional revival comes before the new attacks, even when an earlier target was dead when picked. Resolve it before handing over the phone. The Storyteller may choose nobody. A new attack on the Goon cannot undo the revival.

**Repeated returns and dawn ⚠**. On each return, retire effects made by the previous life. A revived [Courtier](https://wiki.bloodontheclocktower.com/Courtier) can drink again and the old drink stays over. An [Innkeeper](https://wiki.bloodontheclocktower.com/Innkeeper) does not resume their previous protection. Keep effects that still come from another player, and give a new vote token on the next death. See [Abilities](https://wiki.bloodontheclocktower.com/Abilities), [Professor](https://wiki.bloodontheclocktower.com/Professor) and [Ferryman](https://wiki.bloodontheclocktower.com/Ferryman).

Compare how each player appeared at dusk and at dawn. Announce each change once, including a Zombuul’s first apparent death. A death followed by a return, or the reverse, leaves the public token unchanged. Keep both events in review. With no newly announced death, the [Moonchild](https://wiki.bloodontheclocktower.com/Moonchild) and [Klutz](https://wiki.bloodontheclocktower.com/Klutz) have no new choice. This is the app’s interpretation of learning about death, following the [community guide’s same-night examples](https://cfailde.github.io/BotC-guide/BotC%20Guide.html?keywords=Heretic%2CPukka). [Hindu](https://wiki.bloodontheclocktower.com/Hindu) still needs a Traveller announcement, with the token kept secret under Tor.

For each [Grandmother](https://wiki.bloodontheclocktower.com/Grandmother), including a [Pope](https://wiki.bloodontheclocktower.com/Pope) duplicate, use her latest clue in her current life. Give a new clue even for a second return that night. If both picked the same grandchild, a Demon kill triggers both working abilities. Test each save in turn using current [Tea Lady](https://wiki.bloodontheclocktower.com/Tea_Lady) neighbours. Include both possible deaths when checking a forced [Toymaker](https://wiki.bloodontheclocktower.com/Toymaker) pass. An Assassin against Storm Catcher remains a Storyteller ruling as in the [Fabled and Loric rules](RULES_TROUBLE_BREWING.md).

**Linked deaths ⚠** The app resolves the [Grandmother](https://wiki.bloodontheclocktower.com/Grandmother) after the grandchild and the [Harlot](https://wiki.bloodontheclocktower.com/Harlot) after the visitor’s target. Stop when a death settles the game, as for ordered Demon hits. This order is our convention where the wiki leaves timing open. For the [Toymaker](https://wiki.bloodontheclocktower.com/Toymaker), simulate hits on Travellers too. An [Apprentice](https://wiki.bloodontheclocktower.com/Apprentice) with Tea Lady protection can die first and leave the next victim vulnerable. Only non-Travellers count towards the two-player ending.

**Repeated returns** ⚠ Apply the [Professor](https://wiki.bloodontheclocktower.com/Professor) and [Shabaloth](https://wiki.bloodontheclocktower.com/Shabaloth) starting rule on every return. A life cut short before a clue must not suppress the next one. For the Washerwoman, Librarian and Investigator, clear only the returning holder’s prepared selection. Keep any earlier answer in the review and any other [Pope](https://wiki.bloodontheclocktower.com/Pope) copy’s choice intact. Choosing the same legal clue again is allowed.

### 1.3a Choosing someone who died tonight ⚠

A player choosing at night doesn't know who died earlier that night, or who came back to life (TB rules 2.3: it's declared at dawn). Their phone shows the circle as it was at dusk, so they may pick such a player. If their ability needs a living player (Chambermaid, Sailor, Devil's Advocate) or a dead one (Professor) and that's no longer true, they **choose again** (wiki, Chambermaid: "They must choose alive players", and on picking a dead one, "the Storyteller prompts them to choose again"). From then on, their phone shows that player as they really are.

**Leaving the game ⚠** The [Shabaloth](https://wiki.bloodontheclocktower.com/Shabaloth#How_to_Run) and [Professor](https://wiki.bloodontheclocktower.com/Professor#How_to_Run) can return eligible dead players. In this app, Someone left means that person can no longer play, even if their seat remains in the history. Exclude them from the choices, including a player who survived the Shabaloth’s attack and went home before the following night. Recheck a pending answer before spending a use.

**Too few visible choices ⚠** After a [Shabaloth](https://wiki.bloodontheclocktower.com/Shabaloth) or [Professor](https://wiki.bloodontheclocktower.com/Professor) return, the [Chambermaid](https://wiki.bloodontheclocktower.com/Chambermaid#How_to_Run) may have two legal choices but see only one. The app asks the Storyteller to privately indicate one eligible return at a time, only until the required number is available. The chooser still makes every pick. Keep all other returns hidden and limit the correction to this visit.

For the private grimoire, use the current [Tea Lady](https://wiki.bloodontheclocktower.com/Tea_Lady) neighbours and their registration, the [Po](https://wiki.bloodontheclocktower.com/Po) charge from the last actual choice, and the active [Minstrel](https://wiki.bloodontheclocktower.com/Minstrel) effect on each affected seat. The [Courtier](https://wiki.bloodontheclocktower.com/Courtier) counter starts at 1 on the night of the choice and ends at dusk after day 3 of the effect. A temporarily drunk Courtier does not restart that count.

The Zombuul that seemed to die is dead as far as anyone choosing is concerned ("register as dead", 1.2): a dead player the Professor may choose (nothing happens), not a living one for the Chambermaid, Sailor or Devil's Advocate.

### 1.4 The Exorcist ⚠

When the Exorcist (sober) chooses the Demon, the Demon is woken to learn who the Exorcist is and **doesn't wake to attack tonight**. Its other effects still happen: the Pukka's poisoned player still dies, the Shabaloth may still regurgitate, the Po keeps a charge. The Exorcist can't choose the same player two nights running.

**Timing ⚠** Check whether the [Exorcist](https://wiki.bloodontheclocktower.com/Exorcist#How_to_Run) has a working ability and chose a Demon when the choice is made. Keep that result through the night. A [Pukka](https://wiki.bloodontheclocktower.com/Pukka) killing a poisoned Exorcist or a [Shabaloth](https://wiki.bloodontheclocktower.com/Shabaloth) killing the [Courtier](https://wiki.bloodontheclocktower.com/Courtier) who made the Exorcist drunk cannot turn a failed choice into a successful one. A later cure cannot trigger a new reveal. See [abilities while drunk or poisoned](https://wiki.bloodontheclocktower.com/Abilities).

**Multiple choices ⚠**. Resolve each successful [Exorcist](https://wiki.bloodontheclocktower.com/Exorcist) choice separately, whether a Pope duplicate or an extra [Barista](https://wiki.bloodontheclocktower.com/Barista) turn. Tell the Demon who chose them after each hit. The app counts both turns as last night’s choices for the Exorcist and [Devil’s Advocate](https://wiki.bloodontheclocktower.com/Devil%27s_Advocate). Both [Shabaloth](https://wiki.bloodontheclocktower.com/Shabaloth) turns contribute possible victims for the following night’s optional return. These are app rulings for combined abilities. For attacks in sequence, settle each [Angel](https://wiki.bloodontheclocktower.com/Angel) or [Hell’s Librarian](https://wiki.bloodontheclocktower.com/Hell%27s_Librarian) decision before asking about the next target. Only an actual intervention spends that reminder.

### 1.5 The Goon ⚠

Finish the chooser’s turn, then wake the [Goon](https://wiki.bloodontheclocktower.com/Goon#How_to_Run) alone to learn a change of team. Show only the new team or confirm a hand signal. Older saves already signalled the change in person. This counts for the [Chambermaid](https://wiki.bloodontheclocktower.com/Chambermaid) even if her own choice triggered it. If she becomes drunk, that count is for reference only. Staying on the same team or having the change concealed by Tor adds no wake. See also the [community interaction guide](https://cfailde.github.io/BotC-guide/BotC%20Guide.html).

With [Spirit of Ivory](RULES_TROUBLE_BREWING.md#fabled-and-loric-storyteller-characters) at its limit, a good Goon stays good. Only the change to evil is blocked.

Each night, the **first** player to choose the Goon with their own ability (not the Storyteller) is drunk until dusk, and the Goon turns to that player's alignment straight away (changing back and forth while alive). Their ability normally fails until dusk. Targets chosen **before** the Goon in the same action still count (a Shabaloth choosing the Gambler, then the Goon: the Gambler dies). A chooser who was already drunk or poisoned still triggers it. App choice: a drunk or poisoned Goon does nothing.

Follow the [Goon examples](https://wiki.bloodontheclocktower.com/Goon#Examples) for the Courtier naming the Goon. This counts as a choice even though the Courtier points at a character token. If first, the Courtier becomes drunk and the Goon takes their alignment. A healthy [Assassin](https://wiki.bloodontheclocktower.com/Assassin) kills through the Goon's interference. The Goon still changes alignment. Prior drunkenness or poisoning stops that kill.

**Mixed sheets ⚠** Resolve [Shabaloth](https://wiki.bloodontheclocktower.com/Shabaloth) and [Po](https://wiki.bloodontheclocktower.com/Po) attacks in order. Resolve protection, deaths, succession and the win check before the next hit. Killing the Poisoner can free a Goon before it is chosen. A Sweetheart death can put it to sleep. A Goon can stop the remaining attacks. Each [Pope](https://wiki.bloodontheclocktower.com/Pope) copy has its own first choice. Check [Spirit of Ivory](https://wiki.bloodontheclocktower.com/Spirit_of_Ivory) again after each conversion. If the attacker dies their action ends, even if the [Scarlet Woman](https://wiki.bloodontheclocktower.com/Scarlet_Woman) takes over. See [Abilities](https://wiki.bloodontheclocktower.com/Abilities).

When a [Courtier](https://wiki.bloodontheclocktower.com/Courtier) names a character with multiple holders, the Storyteller privately chooses one ★. Check only that player for a Goon reaction.

**Pretend choices and borrowed abilities ⚠** A [Lunatic](https://wiki.bloodontheclocktower.com/Lunatic) can pick a [Goon](https://wiki.bloodontheclocktower.com/Goon) first. Match the chooser’s actual team. The Lunatic makes no real attack and a newly drunk Lunatic gives the Demon no choice. That Goon has now reacted even if the real Demon attacks them next. A [Barista](https://wiki.bloodontheclocktower.com/Barista) can keep the chooser sober. The [Toymaker](https://wiki.bloodontheclocktower.com/Toymaker) must then allow for a lethal attack. Under Tor, keep a team change private.

The app follows the [community guide](https://cfailde.github.io/BotC-guide/BotC%20Guide.html) on a [Philosopher](https://wiki.bloodontheclocktower.com/Philosopher) naming a Goon. As with the Courtier, an active first pick makes the chooser drunk immediately. The choice is spent and the ability was never gained. If a Philosopher successfully gains the Goon ability, check the new holder when targeted. Continue to use their real character for token choices.

### 1.6 The Lunatic ⚠

The Lunatic is an Outsider who thinks they're a Demon (like the Drunk, they're shown a Demon token).

- Night 1 (with Minion and Demon info): shown "These are your Minions" (any players, as many as there are Minions) and 3 good bluffs, chosen by the Storyteller ★. The real Demon learns who the Lunatic is.
- [Lunatic](https://wiki.bloodontheclocktower.com/Lunatic), [Barber](https://wiki.bloodontheclocktower.com/Barber) and [Tor](https://wiki.bloodontheclocktower.com/Tor) ⚠ A new Lunatic believes they are an evil Demon. Keep the true character and team in the private grimoire. Tor suppresses this handoff and shows their true identity on actual death. **App ruling** — transfer the existing Demon token in a Barber swap, as for the Drunk's Townsfolk. If there is no valid token, ★ privately choose a Demon from the extended sheet before any handoff. While the new ability works, introduce the Lunatic individually to each living Demon, even if the Lunatic has no attack that night. Never include the believed token or team in that message.
- The [Lunatic](https://wiki.bloodontheclocktower.com/Lunatic) makes pretend choices as their Demon would. A [Pukka](https://wiki.bloodontheclocktower.com/Pukka) starts on night one, separate from introductions. The real Demon sees the choice before acting. A drunk or poisoned Lunatic still chooses, but gives the real Demon no new information.
- With [Pope](https://wiki.bloodontheclocktower.com/Pope) duplicates, include every working Lunatic in the real Demon’s private introduction. The Minions learn none of them.
- In a five or six player game without Toymaker, the Demon still learns who the Lunatic is. Leave out both sides’ normal team introductions and bluffs. This follows the Lunatic's own ability and the [small game setup](https://wiki.bloodontheclocktower.com/Teensyville).

**One visit for the choice and attack ⚠** Follow [how to run the Lunatic](https://wiki.bloodontheclocktower.com/Lunatic#How_to_Run). Keep the introduction with the normal Demon briefing. Confirm the real Demon’s own character when introducing a working Lunatic, unless Tor conceals it. Without a briefing, a first-night Pukka can learn the identity on their attack screen when only the harmless pretend attack intervenes. Keep the introduction in the Demon info slot if another player makes a choice in between or if the pretended attack could hit a [Goon](https://wiki.bloodontheclocktower.com/Goon). The [Sailor](https://wiki.bloodontheclocktower.com/Sailor) can make the Lunatic drunk after that introduction. Withhold the new picks in that case. Show the names in choice order and put a private ribbon on each target. The Demon can still choose anyone. A pass says nobody was chosen. When the [Exorcist](https://wiki.bloodontheclocktower.com/Exorcist) stops the attack, include the choice with the Exorcist message. Without an eligible visit, deliver it separately. Keep Tor’s separate visits neutral. Only an actual attack turn counts as waking for the Demon’s own ability.

**Multiple Demons and repeated attacks** ⚠ The [Lunatic](https://wiki.bloodontheclocktower.com/Lunatic) gives their choices to the real Demon. **App ruling** — take the working ability and living Demons at the moment of the choice. Show each recipient separately, skipping anyone who has since died or stopped being a Demon. A later cure or new Demon cannot create a retroactive visit. An older shared visit already shown remains complete. With the [Barista](https://wiki.bloodontheclocktower.com/Barista), double the pretend Pukka attack rather than repeating the introductions. A [Toymaker](https://wiki.bloodontheclocktower.com/Toymaker) pass covers both turns but a pretend pass never satisfies the real Demon’s requirement. See the [Mathematician interaction](RULES_SECTS_AND_VIOLETS.md#cross-script-timing).

**Two Po turns ⚠** We read the [Po](https://wiki.bloodontheclocktower.com/Po)’s last choice as the last actual turn, including an earlier [Barista](https://wiki.bloodontheclocktower.com/Barista) turn tonight. Choosing nobody then requires three choices on the second turn. Spending a charge on turn one leaves an ordinary turn two. Skipping a wake is no choice. Mirror this on a Lunatic’s phone without giving them real attacks. A new holder starts fresh. See also [community examples](https://www.reddit.com/r/BloodOnTheClocktower/comments/1mvh2hy).

**Poison at death ⚠** The [Pukka](https://wiki.bloodontheclocktower.com/Pukka#How_to_Run) removes poison after the death. The [Sage](https://wiki.bloodontheclocktower.com/Sage) or [Ravenkeeper](https://wiki.bloodontheclocktower.com/Ravenkeeper) gets their clue as they were when killed. Keep that fact for the private prompt and review. A Barista can keep the victim healthy. The Vortox can still require a false clue. A fresh life gets a fresh check.

**Ongoing impairment ⚠** The [Minstrel](https://wiki.bloodontheclocktower.com/Minstrel) needs a working ability to continue making others drunk. For example, a Barista can keep a Poisoner healthy to interrupt it. See [States](https://wiki.bloodontheclocktower.com/States) and the [mixed timing notes](RULES_SECTS_AND_VIOLETS.md#cross-script-timing).

### 1.7 Mastermind ⚠

If the Demon dies by **execution** and that would end the game, a working Mastermind extends play one more night and day. On that day, if a player is executed, **their team loses**. Otherwise good normally wins at dusk because the Demon is still dead.

Keep track of the ability that extended play. Losing it through death, poisoning, drunkenness or a role change releases the normal win check immediately. A second [Butcher](https://wiki.bloodontheclocktower.com/Butcher) execution of the Mastermind on the original day can end play this way. A replacement Mastermind cannot take over. Respect a retained ability under the [Mastermind and Vigormortis jinx](https://wiki.bloodontheclocktower.com/Mastermind). See [Abilities](https://wiki.bloodontheclocktower.com/Abilities) and the [community guide](https://cfailde.github.io/BotC-guide/BotC%20Guide.html).

**App ruling for a new Demon.** [Players disagree](https://www.reddit.com/r/BloodOnTheClocktower/comments/1tsvy3h/pithag_creates_a_demon_while_the_mastermind/) about a [Pit-Hag](https://wiki.bloodontheclocktower.com/Pit-Hag) creating a Demon during the extension. We keep the deciding execution while the original Mastermind works. With no execution and a living Demon, run ordinary dusk checks including the Mayor and Vortox. The extension ends that dusk even when play continues.

The [Mastermind](https://wiki.bloodontheclocktower.com/Mastermind) overrides the usual two-player ending even if Travellers remain. A Zombuul's apparent death or two living, working [Twins](https://wiki.bloodontheclocktower.com/Evil_Twin) already keep play going, so neither triggers the extra day. On that extra day the execution itself settles the result even if the executed player survives.

### 1.8 Durations

- The Courtier's drunk lasts 3 nights and 3 days: from tonight until the dusk 3 nights later.
- ⚠ With a working [Spy](https://wiki.bloodontheclocktower.com/Spy) or [Recluse](https://wiki.bloodontheclocktower.com/Recluse), resolve each check separately. A Spy can count as good for a [Pacifist](https://wiki.bloodontheclocktower.com/Pacifist) save. If they actually die, ask whether they count as a Minion to the [Minstrel](https://wiki.bloodontheclocktower.com/Minstrel) and independently whether they count as an Outsider to the [Godfather](https://wiki.bloodontheclocktower.com/Godfather). A Recluse can count as a Minion or register away from Outsider. Check at the time of death, before applying the resulting drunkenness. Include working abilities restored by the [Bone Collector](https://wiki.bloodontheclocktower.com/Bone_Collector).
- The Minstrel: when a Minion dies by execution, every other player (not Travellers, not the Minstrel) is drunk until dusk tomorrow.
- Innkeeper's and Sailor's drunk: until dusk. Devil's Advocate: tomorrow's execution.

---

## 2. Setup

- **Godfather** [−1 or +1 Outsider] ★: the Storyteller adds or removes one Outsider (not neither).
- **Lunatic**: their token is swapped for a Demon token (usually the real Demon's), like the Drunk.
- **Grandmother**: the grandchild (any good Townsfolk or Outsider) is chosen at their night-1 step ★.

---

## 3. Characters

### Townsfolk

- **Grandmother** ⚠ (night 1): learns a good player and their character (the grandchild). If the **Demon** kills the grandchild (any Demon kill, the Pukka's included), the Grandmother dies too. Execution or other deaths don't count.
- Choose the [Grandmother](https://wiki.bloodontheclocktower.com/Grandmother#How_to_Run)’s real grandchild privately even when her clue is arbitrary. A drunk or poisoned Grandmother may see a different person and token. Test her ability again after the grandchild dies. If a [Courtier](https://wiki.bloodontheclocktower.com/Courtier) grandchild was making her drunk, their death ends that effect in time. Keep the private reminder on the real grandchild. If a different [Sailor](https://wiki.bloodontheclocktower.com/Grandmother#Examples) is still making her drunk, the Grandmother survives. Sobering up later cannot retroactively kill her. The timing when the grandchild is the source follows [immediate loss of ongoing effects](https://wiki.bloodontheclocktower.com/Abilities) and the [community interaction guide](https://cfailde.github.io/test-pwa/).
- **Sailor** ⚠ (each night): chooses an alive player (may be themself): ★ either the Sailor or the chosen player is drunk until dusk (choosing themself: the Sailor). Can't die while sober.
- [Chambermaid](https://wiki.bloodontheclocktower.com/Chambermaid) ⚠ Record who actually woke at the time. A [Godfather](https://wiki.bloodontheclocktower.com/Godfather) shown Outsiders counts even if the answer was none or the token changes hands later. Ignore skipped steps and count any one player at most once.
- **Chambermaid** (each night): chooses 2 alive players (not themself): how many woke tonight because of their **own** ability (drunk ones count; Storyteller wake-ups, Minion/Demon info and being woken by someone else's ability don't).
- **Exorcist** ⚠ (night\*): see 1.4.
- **Innkeeper** ⚠ (night\*): chooses 2 players (may include themself): they can't die tonight, ★ 1 of them is drunk until dusk.
- **Gambler** (night\*): chooses a player (anyone, even dead or themself) and guesses their character: if wrong, the Gambler dies (protection applies).
- **Gossip** ★ Judge the statement for each [Gossip](https://wiki.bloodontheclocktower.com/Gossip) separately, including a second holder through [Pope](https://wiki.bloodontheclocktower.com/Pope) or an [Apprentice](https://wiki.bloodontheclocktower.com/Apprentice). Only a true statement from a player whose ability works tonight gives a death. Choose the victim ★ and check protection. Older games with a single shared mark retain its original meaning.
- **Night deaths ⚠** After resolving a [Gossip](https://wiki.bloodontheclocktower.com/Gossip), [Tinker](https://wiki.bloodontheclocktower.com/Tinker) or [Moonchild](https://wiki.bloodontheclocktower.com/Moonchild) death, check the [victory conditions](https://wiki.bloodontheclocktower.com/Rules_Explanation) before continuing. Confirm the winning result before any further night action, including a possible resurrection.
- **Courtier** (once, night): chooses a character. One holder is drunk for 3 nights and 3 days (1.5 and 1.8). Used up even if that character isn't in play. Ends if the Courtier dies or is drunk/poisoned (and resumes if sober again within the time).
- **Professor** (once, night\*): may choose a dead player: if they're a Townsfolk, they're resurrected (1.3). Used up either way.
- **Minstrel** ⚠: 1.8.
- **Tea Lady** ⚠: 1.1.
- **Pacifist** ★: 1.1.
- **Fool** ⚠: 1.1.

### Outsiders

- **[Tinker](https://wiki.bloodontheclocktower.com/Tinker#How_to_Run)** ★. A working Tinker can die at any time. The night sheet slot is a reminder. Also allow it from the private grimoire throughout every night, including night one. Resolve protection and check victory before confirming. Announce a daytime death immediately and a night death at dawn without its cause.
- **[Moonchild](https://wiki.bloodontheclocktower.com/Moonchild)** ⚠. Record one public choice of a visibly living player promptly on learning of each death. The Storyteller privately records the public choice, with a private reminder if forgotten. Never identify the Moonchild on the public timer. Resolve at the Moonchild slot the coming night without waking them. A new death after resurrection allows a fresh choice. Record the target’s registration when chosen, even if a Goon turns later. Check the Moonchild’s sobriety and health and the target’s protection at night. Historical choices without a recorded registration retain the old night check.
- **Goon** ⚠: 1.5.
- **Lunatic** ⚠: 1.6.

### Minions

- Keep Minion introductions separate from the [Godfather’s Outsider clue](https://wiki.bloodontheclocktower.com/Godfather#How_to_Run). The official first-night sheet places the Demon introduction, [Sailor](https://wiki.bloodontheclocktower.com/Sailor) and [Courtier](https://wiki.bloodontheclocktower.com/Courtier) before that clue. Recheck sobriety there. Other Minions do not receive the clue.
- ★ For [Godfather](https://wiki.bloodontheclocktower.com/Godfather) starting information show distinct Outsider tokens. A working [Recluse](https://wiki.bloodontheclocktower.com/Recluse) can be omitted. Each working [Spy](https://wiki.bloodontheclocktower.com/Spy) can add one possible Outsider character. Keep any definite Outsiders, including the real Drunk. Barista truth uses the actual set. For a poisoned recipient choose the whole clue privately. Never show holders or the reason for a substitution.
- ⚠ [Godfather](https://wiki.bloodontheclocktower.com/Godfather) checks whether an Outsider died during the day. Use the character at death even if a [Barber](https://wiki.bloodontheclocktower.com/Barber) swap or [Pit-Hag](https://wiki.bloodontheclocktower.com/Pit-Hag) change happens before the Godfather wakes. A later change into an Outsider does not create a kill.
- **Godfather** (night 1): learns which Outsiders are in play (their tokens). Night\*: if an Outsider died **today** (any cause by day), chooses a player who dies. Two daytime deaths still grant [one kill](https://wiki.bloodontheclocktower.com/Godfather). Night deaths do not trigger it.
- **Devil's Advocate** (each night): chooses a living player (not last night's): if executed tomorrow, they don't die (1.1).
- **Assassin** ⚠ (once, night\*): may choose a player: they die, whatever protects them. Used up even if drunk or poisoned (app choice).
- **Mastermind** ⚠: 1.7.

### Demons

- **Zombuul** ⚠: each night\*, if nobody died today, chooses a player: they die. First death: 1.2.
- On mixed sheets, [Monk](https://wiki.bloodontheclocktower.com/Monk) and [Soldier](https://wiki.bloodontheclocktower.com/Soldier) protection stops the [Pukka](https://wiki.bloodontheclocktower.com/Pukka) poisoning a new target as well as killing the previous one. These are separate checks. See [Trouble Brewing](RULES_TROUBLE_BREWING.md) and [Pukka interaction examples](https://botc.me/character/pukka).
- **Self-poisoning ⚠** If the [Pukka](https://wiki.bloodontheclocktower.com/Pukka) poisons themself, their ability stops before the earlier death. Keep that earlier target healthy and the attack suspended. Following the [self-poisoning example](https://botc.me/character/pukka), keep both markers. The app resolves suspended attacks at the next working Pukka turn, following its normal poison timing.
- **Pukka** ⚠: each night, **including the first**, chooses a player: they're poisoned. At its next step, apply the [new poison](https://wiki.bloodontheclocktower.com/Pukka) first. This can disable the Tea Lady or Grandmother. Then the previously poisoned player **dies** (as a Demon kill, so protection applies), then is healthy. A drunk Pukka poisons nobody; while the Pukka is drunk the poisoned player is healthy and doesn't die, but the poison resumes when it's sober.
- **Shabaloth** ⚠: each night\*, chooses 2 players (dead ones allowed): they die. ★ At its next step (before it wakes), you may regurgitate one dead player it chose last night (1.3).
- **Po** ⚠: each night\*, may choose a player (or no-one). If its last choice was no-one, it must choose 3 players tonight. A no-one choice while drunk still charges it; nights it didn't wake (Exorcist) don't count.
- **[Toymaker](https://wiki.bloodontheclocktower.com/Toymaker)** interactions (app rulings using each character’s normal rules). The [Po](https://wiki.bloodontheclocktower.com/Po) choosing nobody counts as a pass and charges it. A forced sleep never charges it. A charged Po must choose three on its next normal turn. A night without a fresh attack still resolves the [Pukka](https://wiki.bloodontheclocktower.com/Pukka)’s previous poison and the [Shabaloth](https://wiki.bloodontheclocktower.com/Shabaloth)’s possible regurgitation. The Lunatic sees the same choice but cannot fulfil the real Demon’s obligation. A Zombuul without an attack turn owes the same pass as before.

No BMR Demon starpasses: a Demon choosing themself dies.

### Travellers (BMR set)

- **Apprentice** ★ ⚠: on their first night (night 1, or the night they arrive), you choose a Townsfolk ability (if good) or a Minion ability (if evil) from the script; one not in play is almost always best. They're woken and shown it ("You are", then its token) before they use it, and use it that night if it acts then. An ability that only works on the first night works on theirs (wiki, Apprentice: How to Run). They're still a Traveller: exiled, not executed, and not counted where Travellers aren't. With the Fool's ability, being exiled doesn't kill them the first time (wiki, Apprentice: Examples); the Virgin's and the Baron's do nothing for them. Any Traveller can join any script, so the Apprentice can be on Trouble Brewing or Sects & Violets too, with that script's abilities.
- **[Matron](https://wiki.bloodontheclocktower.com/Matron#How_to_Run)** ⚠. Each day during either discussion or nominations the Matron may swap up to three pairs consecutively. A player can move several times. Leave anyone who cannot move in place. Finishing after one or two swaps ends that use for the day. Choosing none makes no change. The Barista's extra use gives a second turn. While the Matron works, keep private chats seated and between immediate neighbours.
  - Preview all choices on the public circle. The Storyteller holds to apply the whole turn in order. Update neighbours immediately, keeping each player's character and reminders with them. A drunk or poisoned Matron's choices move nobody. Older games with individual swaps keep the resulting seats and count each group of up to three as a completed turn.
- **[Judge](https://wiki.bloodontheclocktower.com/Judge#How_to_Run)** ⚠ (nominations, once per game). Only the current nomination by another player qualifies, from declaration until the next nomination. Never an exile. For an execution, ask if the Judge forced it. A forced pass executes the nominee immediately with normal protection and win checks. A separate action records a forced failure. The nominee gets zero votes for execution, so a previous leader can still be on the block. Preserve hands already raised for the Flowergirl and ghost votes. If no nominations are logged, the Storyteller identifies the current nominee. An impaired Judge spends the ability without changing the vote.
- [Bishop](https://wiki.bloodontheclocktower.com/Bishop). Keep nominations open while the opposing nomination is still owed and possible. Recording the Bishop as a proxy does not expose them to a [Witch](https://wiki.bloodontheclocktower.com/Witch) curse. A [Bone Collector](https://wiki.bloodontheclocktower.com/Bone_Collector) can restore a dead Traveller's ability temporarily, including the Voudon voting rule.
- **Bishop** ⚠ (nominations): while the ability works, only the Storyteller nominates for execution, as often as they like. Before closing nominations each day they must nominate at least one **evil** player for a good Bishop, or one **good** player for an evil Bishop. The nomination counts regardless of the vote. Exile calls are separate. The private reminder resets each day. Where nominations are recorded, log the Storyteller's as the Bishop's and clear the warning automatically. Elsewhere the Storyteller can mark it done. [Official Bishop, How to Run](https://wiki.bloodontheclocktower.com/Bishop#How_to_Run).
- **[Voudon](https://wiki.bloodontheclocktower.com/Voudon)** ⚠ (nominations). Only the Voudon and players who register as dead vote on executions. Dead players can vote on every nomination without needing or spending a token. Show this rule in place of vote targets, including while counting hands. The highest positive total puts someone on the block, even a single vote. A tie leaves nobody on the block. If the Voudon is exiled, the leader stays. A new nominee must beat that total and reach at least half the living players, rounded up. Nominating and supporting exiles work as usual.

---

## 4. Win checks added for BMR

- The Zombuul's first death doesn't end the game (the Demon is still alive).
- Mastermind: 1.7.
- Everything else as Trouble Brewing (and S&V's checks if those characters are in play).

---

## 5. How the app runs it

- Protection is checked for every death (Demon, execution, Godfather, Gossip, Gambler, Moonchild, Tinker, Slayer, …), with a line saying who saved them.
- **Night steps added automatically**: the Demon told about the Lunatic's choices and about the Exorcist; Demon steps "asleep" after the Exorcist (only automatic effects, e.g. the Pukka's victim, happen); the Gossip's and Tinker's steps are your decisions.
- **Day screen**: "The Gossip's statement was true" toggle, "Moonchild chooses", Pacifist and Devil's Advocate at execution, "executed but survives".
- The [Apprentice](https://wiki.bloodontheclocktower.com/Apprentice) can take an on-script Minion ability that is already in play. For the [Evil Twin](https://wiki.bloodontheclocktower.com/Evil_Twin), ★ choose their own partner. Keep the Traveller token and resolve each pair as described in [the shared interaction rules](RULES_SECTS_AND_VIOLETS.md#multiple-twins-and-interrupted-visits).
- **The Apprentice**: at their step, the script's Townsfolk (or Minions) are tokens to pick from, marked where it matters (in play, a bluff, does nothing for a Traveller), then the Fortune Teller's red herring or the Evil Twin's twin if it needs one. Their phone shows the token. A gained ability works as the character's own: its step in its place (titled "Washerwoman (Apprentice)"), its own Washerwoman, Librarian or Investigator info, protection (the Soldier, the Monk, the Sailor, the Tea Lady, the Fool, exile included), the Mayor, the Scarlet Woman, the Spy's registration, and the Vortox's false info for a Townsfolk ability. One who arrives later is woken straight after dusk. An ability the app doesn't run itself yet (another script's, as a custom script could have) still wakes them whenever that character would, with its official reminder to go by (on their first night with it, the first-night one, where it has one). A test gives every Townsfolk's and Minion's ability, on each script and from the rest, and checks that each of their steps can be filled in.

Scenario tests: `src/engine/characters/bmr/bmr.test.ts`, `src/engine/characters/travellers/apprentice.test.ts`, `src/engine/characters/travellers/travellers.test.ts`.

---

## 6. Sources

Official character pages on the wiki ("How to Run", "Examples", "Tips & Tricks"): Lunatic, Zombuul, Pukka, Shabaloth, Po, Goon, Mastermind, Professor, Courtier, Exorcist, Innkeeper, Sailor, Tea Lady, Fool, Pacifist, Grandmother, Gambler, Gossip, Chambermaid, Moonchild, Tinker, Godfather, Devil's Advocate, Assassin, Minstrel, Apprentice, Judge, Matron, Bishop, Voudon: `https://wiki.bloodontheclocktower.com/<Name>`. Ability text, reminders and night order: The Pandemonium Institute's `roles.json` and `nightsheet.json`.

App choices (the wiki doesn't say; flagged for playtesting): a drunk or poisoned Goon does nothing; the Assassin used up while drunk; the Courtier affects the true character's holder (not a Drunk who believes it); the Po's 3 choices are 3 different players.
