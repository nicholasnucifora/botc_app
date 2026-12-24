import { getCharacter } from '../../data/characters';
import type { Script } from '../../data/scripts';
import { duchessGroup } from '../characters/storyteller/duchess';
import { knavesPair } from '../characters/storyteller/knaves';
import { stormCard } from '../characters/storyteller/stormCatcher';
import { immediateTorDeath, type TorDeath } from '../characters/storyteller/tor';
import { named, note, strong, type NotePart } from '../day/note';
import type { NightStep } from '../night/plan';
import { fibbinUse } from '../selectors/storyteller';
import type { Consequence } from '../model/events';
import { bagCounts, bagCountGuide, sameCounts } from '../setup/counts';
import { alignmentOf, seatedPlayers, nonTravellers } from '../selectors/players';
import { publicJinxLines, withSupplement } from '../setup/bootlegger';
import { info, positive, side, type Scene, type Told } from './recapScene';

function effect(characterId: string, ...lines: NotePart[][]): Told {
  return {
    title: characterId === 'hellslibrarian' ? 'Hell’s Librarian' : getCharacter(characterId).name,
    icon: { characterId },
    lines,
  };
}

function stormSetup({ after, everyone }: Scene) {
  const storm = stormCard(after);
  return storm
    ? [
        effect(
          'stormcatcher',
          note`Favoured the ${named(storm.characterId)}. ${storm.holderIds.length ? note`Protected ${everyone(storm.holderIds)}.` : 'Nobody had that character.'}`,
        ),
      ]
    : [];
}

function knaves(scene: Scene, switched: boolean) {
  const pair = knavesPair(scene.after);
  return pair
    ? [
        effect(
          'knaves',
          note`${switched ? 'Switched duties. ' : ''}${strong(pair.truth.name)} was to tell the truth and ${strong(pair.lies.name)} was to lie.`,
        ),
      ]
    : [];
}

function waking(scene: Scene) {
  const { after, everyone } = scene;
  const pair = after.revolutionaries;
  if (!pair) return [];
  const alignment = alignmentOf(after.players[pair[0]]!);
  const wake = after.revolutionaryWakeTogether;
  return [
    effect(
      'revolutionary',
      note`${everyone(pair)} were paired${alignment ? note` on the ${side(alignment)} team` : []}${wake === null ? '' : wake ? ' and agreed to wake together' : ' and chose to wake separately'}.`,
    ),
  ];
}

/** Use the final deal, never discarded edits to the bag or abandoned setup choices. */
export function openingEffects(scene: Scene, script: Script): Told[] {
  const { after, everyone } = scene;
  const sheet = withSupplement(script, after.bootlegger);
  const has = (id: string) => after.storytellerCharacters.includes(id);
  const entries: Told[] = [];
  if (after.angelProtected.length)
    entries.push(effect('angel', note`Protected ${everyone(after.angelProtected)}.`));
  entries.push(...waking(scene), ...knaves(scene, false));
  entries.push(...stormSetup(scene));
  if (has('buddhist'))
    entries.push(
      effect('buddhist', [
        'The first two minutes of each discussion were reserved for new players.',
      ]),
    );
  if (has('sentinel')) {
    // A random bag may determine the count without a manual +/- selection.
    const ids =
      after.bag?.characterIds ??
      seatedPlayers(after).flatMap((p) => (p.characterId ? [p.characterId] : []));
    const counts = bagCounts(ids);
    const guide = bagCountGuide(
      sheet,
      nonTravellers(after).length,
      ids,
      after.storytellerCharacters,
      counts,
      after.bag?.outsiderChoices,
    );
    const change =
      after.bag?.outsiderChoices?.sentinel ??
      (guide?.expected && sameCounts(guide.expected, counts)
        ? guide.changes.find((c) => c.id === 'sentinel')?.delta
        : null);
    if (change != null)
      entries.push(
        effect('sentinel', [
          change === 0
            ? 'Kept the Outsider count unchanged.'
            : change > 0
              ? 'Added one Outsider in place of a Townsfolk.'
              : 'Replaced one Outsider with a Townsfolk.',
        ]),
      );
  }
  const seats = seatedPlayers(after);
  if (has('pope')) {
    const copies = [...new Set(seats.map((p) => p.characterId))].flatMap((id) => {
      const holders = seats.filter((p) => p.characterId === id);
      if (!id || holders.length < 2) return [];
      return [
        note`${everyone(holders.map((p) => p.id))} drew the ${named(id)}.${after.bluffs.includes(id) ? ' It was also a Demon bluff.' : ''}`,
      ];
    });
    if (copies.length) entries.push(effect('pope', ...copies));
  }
  if (has('gardener'))
    entries.push(
      effect(
        'gardener',
        ...seats.flatMap((p) =>
          p.characterId
            ? [
                note`${scene.ledBy(p.characterId, p.id).who(p.id)} was assigned the ${named(p.characterId)}.`,
              ]
            : [],
        ),
      ),
    );
  const extra = after.bootlegger;
  if (extra && (extra.characterIds.length || extra.rules.length))
    entries.push(
      effect(
        'bootlegger',
        ...(extra.characterIds.length
          ? [
              note`Added to the sheet: ${extra.characterIds.flatMap((id, i) => [...(i ? [', '] : []), named(id)])}.`,
            ]
          : []),
        ...extra.rules.map((rule) => note`House rule: ${rule}`),
      ),
    );
  const jinxes = publicJinxLines(sheet);
  if (jinxes.length) entries.push(effect('djinn', ...jinxes.map((line) => [line])));
  return entries;
}

export function missedVisit(scene: Scene, night: number): Told[] {
  const { before, everyone } = scene;
  if (!before.duchess || !before.storytellerCharacters.includes('duchess')) return [];
  const group = duchessGroup(before, night - 1);
  if (group.ready || !group.visitorIds.length) return [];
  return [
    effect(
      'duchess',
      note`${everyone(group.visitorIds)} volunteered. ${group.changed ? 'The group changed before dusk.' : 'Exactly three were needed.'} Nobody visited.`,
    ),
  ];
}

export function torReveal(scene: Scene, id: string, tor: TorDeath['tor']) {
  return effect(
    'tor',
    note`${scene.who(id)} learned they were the ${side(tor.alignment)} ${named(tor.characterId)}.`,
  );
}

function assigned(scene: Scene, id: string, reminder: Consequence, edit: boolean, due?: number) {
  const timingLabel = {
    now: 'now',
    night: due ? `Night ${due}` : 'next night',
    day: due ? `Day ${due}` : 'next day',
    nominations: due ? `Day ${due} nominations` : 'nominations',
  }[reminder.when];
  return note`${edit ? 'Updated consequence' : 'Consequence'} for ${scene.who(id)} (${timingLabel}): “${reminder.note}”`;
}

/** A reminder is a decision, not proof that someone carried it out at the table. */
export function storytellerEffects(scene: Scene, step?: NightStep): Told[] {
  const { before, after, take, who, everyone } = scene;
  const entries: Told[] = [];
  if (before.phase.kind === 'setup') return entries;
  if (take('StormCatcherNamed').length) entries.push(...stormSetup(scene));
  if (take('KnavesSet').length) entries.push(...knaves(scene, false));
  for (const { playerIds } of take('AngelProtectionSet')) {
    const added = playerIds.filter((id) => !before.angelProtected.includes(id));
    const removed = before.angelProtected.filter((id) => !playerIds.includes(id));
    if (added.length || removed.length)
      entries.push(
        effect(
          'angel',
          ...(added.length ? [note`Protected ${everyone(added)}.`] : []),
          ...(removed.length ? [note`Protection ended for ${everyone(removed)}.`] : []),
        ),
      );
  }
  for (const { deathIndex, reminder } of take('AngelConsequenceSet')) {
    const death = after.deaths[deathIndex];
    if (death && reminder)
      entries.push(
        effect(
          'angel',
          note`${who(death.playerId)} died under protection.`,
          assigned(
            scene,
            reminder.playerId,
            reminder,
            !!before.deaths[deathIndex]?.angel,
            death.angel?.due,
          ),
        ),
      );
  }
  for (const { playerId, reminder, reminderId } of take('LibrarianConsequenceSet')) {
    if (reminder === 'later')
      entries.push(effect('hellslibrarian', note`${who(playerId)} broke silence.`));
    else if (reminder)
      entries.push(
        effect(
          'hellslibrarian',
          assigned(
            scene,
            playerId,
            reminder,
            !!before.librarianCases.find((c) => c.reminderId === reminderId)?.reminder,
            after.librarianCases.find((c) => c.reminderId === reminderId)?.reminder?.due,
          ),
        ),
      );
  }
  for (const { playerId, outcome } of take('LibrarianRuling'))
    entries.push(
      effect(
        'hellslibrarian',
        outcome === 'survived'
          ? note`${who(playerId)} broke silence but ${positive('survived')} the death attempt.`
          : note`${who(playerId)} broke silence. The Storyteller chose no consequence.`,
      ),
    );
  for (const { source, demonId, targetId, redirectId } of take('AttackChanged')) {
    entries.push(
      effect(
        source,
        redirectId
          ? note`${info('Redirected')} ${who(demonId)}’s attack from ${who(targetId)} to ${who(redirectId)}.`
          : note`${info('Stopped')} ${who(demonId)}’s attack on ${who(targetId)}.`,
      ),
    );
  }
  for (const { playerId, ladyId } of take('TeaLadySaved'))
    entries.push(
      effect(
        'tealady',
        note`${who(ladyId)} counted both neighbours as good and ${positive('protected')} ${who(playerId)}.`,
      ),
    );
  for (const { playerId } of take('StormCatcherSaved'))
    entries.push(
      effect('stormcatcher', note`${who(playerId)} was ${positive('saved from death')}.`),
    );
  for (const { source, playerIds } of take('TeamChangeBlocked'))
    entries.push(effect(source, note`Prevented ${everyone(playerIds)} from changing teams.`));
  for (const { finalDay } of take('FerrymanDecided')) {
    const ids = after.ferryman?.returned;
    if (finalDay && ids)
      entries.push(
        effect(
          'ferryman',
          ids.length
            ? note`${everyone(ids)} ${positive('regained')} ${ids.length === 1 ? 'a dead vote' : 'their dead votes'}.`
            : ['No dead votes needed returning.'],
        ),
      );
  }
  for (const { playerId, goal, given } of take('ZenomancerGoalSet')) {
    if (given)
      entries.push(effect('zenomancer', note`${who(playerId)} received a goal: “${goal}”`));
  }
  for (const { playerId } of take('ZenomancerGoalAchieved')) {
    const goal = after.zenomancerGoals.find((g) => g.playerId === playerId);
    if (goal)
      entries.push(
        effect(
          'zenomancer',
          note`${who(playerId)} ${positive('achieved')} the goal “${goal.goal}”`,
        ),
      );
  }
  for (const { playerId, clue } of take('ZenomancerClueGiven'))
    entries.push(
      effect(
        'zenomancer',
        clue === null
          ? note`${who(playerId)} received a spoken clue.`
          : note`${who(playerId)} was told “${clue}”`,
      ),
    );
  for (const { playerId } of take('ZenomancerGoalRemoved')) {
    const old = before.zenomancerGoals.find((g) => g.playerId === playerId);
    if (old && old.stage !== 'draft')
      entries.push(effect('zenomancer', note`${who(playerId)}’s goal was cleared.`));
  }
  for (const { playerId } of take('TorDeathShown')) {
    const death = immediateTorDeath(before);
    if (death?.playerId === playerId) entries.push(torReveal(scene, playerId, death.tor));
  }
  if (take('RevolutionariesPaired').length || take('RevolutionaryWakeSet').length)
    entries.push(...waking(scene));
  for (const { playerId, characterId, alignment } of take('RevolutionaryRegistered')) {
    const check =
      step?.characterId && step.actorIds.length
        ? note`${everyone(step.actorIds)}’s ${named(step.characterId)} check`
        : ['this check'];
    entries.push(
      effect(
        'revolutionary',
        note`${who(playerId)} registered as ${alignment ? side(alignment) : ''}${alignment && characterId ? ' and ' : ''}${characterId ? note`the ${named(characterId)}` : []} for ${check}.`,
      ),
    );
  }
  if (take('KnavesSwitched').length) entries.push(...knaves(scene, true));
  for (const { mode } of take('FiascoReminderSet')) {
    if (mode === 'announce')
      entries.push(
        effect('deusexfiasco', ['The Storyteller scheduled a correction announcement for dawn.']),
      );
    else if (before.fiascoReminder === 'announce')
      entries.push(
        effect('deusexfiasco', ['The Storyteller announced a mistake had been corrected.']),
      );
  }
  return entries;
}

/** The selected speaker and their instruction belong alongside the answer. */
export function knaveLines(scene: Scene): NotePart[][] {
  const hosts = knavesPair(scene.before);
  if (!hosts) return [];
  const rules = {
    truth: 'the usual correct answer was required',
    lie: 'a false answer was required',
    true: 'the ability required true information',
    false: 'the Vortox required false information',
    any: 'either true or false information was allowed',
  };
  const fibbin = !fibbinUse(scene.before) && fibbinUse(scene.after);
  return scene.take('KnaveAnswered').map(({ playerId, speaker, rule }) => {
    const detail =
      fibbin && fibbin.playerId === playerId ? 'the Fibbin overrode the usual answer' : rules[rule];
    return note`${named('knaves')} · ${strong(hosts[speaker].name)} answered ${scene.who(playerId)} (${detail}).`;
  });
}
