import { getCharacter } from '../../data/characters';
import { SCRIPT_LISTINGS, getScript, type Script } from '../../data/scripts';
import type { Bootlegger } from '../model/events';
import type { GameState } from '../model/state';
import { publicJinxes } from './jinxes';

export const EMPTY_BOOTLEGGER: Bootlegger = { characterIds: [], rules: [] };

/** Only offer characters the app can actually run. Every base character stays on the sheet. */
export function supplementChoices(scriptId: string, snapshot?: Script) {
  const base = getScript(scriptId, snapshot?.base ?? snapshot);
  return [
    ...new Set(
      SCRIPT_LISTINGS.flatMap((item) =>
        item.status === 'ready' && item.script ? item.script.characterIds : [],
      ),
    ),
  ].filter((id) => !base.characterIds.includes(id));
}

export function validSupplement(scriptId: string, extra: Bootlegger, snapshot?: Script) {
  if (
    !SCRIPT_LISTINGS.some((s) => s.id === scriptId && s.script) &&
    !(scriptId.startsWith('custom-') && snapshot?.id === scriptId)
  )
    return false;
  const choices = new Set(supplementChoices(scriptId, snapshot));
  return (
    extra.characterIds.every((id) => choices.has(id)) &&
    new Set(extra.characterIds).size === extra.characterIds.length &&
    new Set(extra.rules).size === extra.rules.length
  );
}

/** This is the public list of possibilities, never derived from the deal. */
export function withSupplement(base: Script, extra?: Bootlegger | null): Script {
  if (!extra?.characterIds.length) return base;
  const ids = extra.characterIds.filter((id) => !base.characterIds.includes(id));
  return ids.length
    ? { ...base, base: base.base ?? base, characterIds: [...base.characterIds, ...ids] }
    : base;
}

export function gameScript(state: Pick<GameState, 'scriptId' | 'bootlegger' | 'customScript'>) {
  return withSupplement(getScript(state.scriptId, state.customScript), state.bootlegger);
}

export function extraAbilities(extra: Bootlegger) {
  return extra.characterIds.map((id) => {
    const c = getCharacter(id);
    return `${c.name} (${c.team}) · ${c.ability}`;
  });
}

export function publicJinxLines(script: Script) {
  return publicJinxes(script).map(
    ({ first, second, reason }) => `${first.name} and ${second.name} · ${reason}`,
  );
}

/** Plain text for players with a printed base sheet. Never include anything from the private bag. */
export function playerSupplement(script: Script, extra: Bootlegger) {
  const jinxes = publicJinxLines(withSupplement(script, extra));
  const additions = extraAbilities(extra);
  return [
    `${script.name} · Bootlegger`,
    ...(additions.length ? ['Extra possibilities, even if nobody drew them', ...additions] : []),
    ...(extra.rules.length ? ['House rules', ...extra.rules] : []),
    ...(jinxes.length ? ['Djinn', ...jinxes] : []),
  ].join('\n\n');
}

/** Keep the public sheet valid if the Storyteller wants to take an addition off it. */
export function requiredExtras(
  extra: Bootlegger | null | undefined,
  ids: readonly string[],
  drunk: string | null,
  bluffs: readonly string[],
  stormCatcher?: string | null,
) {
  return (
    extra?.characterIds.filter(
      (id) => ids.includes(id) || id === drunk || id === stormCatcher || bluffs.includes(id),
    ) ?? []
  );
}
