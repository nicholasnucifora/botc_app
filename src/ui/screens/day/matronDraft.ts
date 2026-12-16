import { useState } from 'react';
import { z } from 'zod';
import { currentHostId } from '../../../app/hostSession';
import { canMoveSeat, matronLimit, matronPlan, MATRON_LIMIT } from '../../../engine/day/matron';
import type { GameState } from '../../../engine/model/state';

const draftSchema = z.object({
  actor: z.string(),
  first: z.string().nullable(),
  pairs: z.array(z.tuple([z.string(), z.string()])).max(MATRON_LIMIT),
  review: z.boolean(),
});
export type MatronDraft = z.infer<typeof draftSchema>;

/** A reload while the Matron has the phone must reopen the public picker. Only store
 * unconfirmed input in this tab. The actual seating always comes from the game log. */
function readDraft(key: string, state: GameState) {
  try {
    const draft = draftSchema.parse(JSON.parse(sessionStorage.getItem(key) ?? 'null'));
    if (
      !matronLimit(state, draft.actor) ||
      (draft.first !== null && !canMoveSeat(state, draft.first)) ||
      (draft.pairs.length && !matronPlan(state, draft.actor, draft.pairs))
    )
      return null;
    return draft;
  } catch {
    return null;
  }
}

export function useMatronDraft(state: GameState, day: number) {
  const key = JSON.stringify(['botc.matron', currentHostId(), state.id, day]);
  const [draft, setDraft] = useState(() => readDraft(key, state));
  const change = (next: MatronDraft | null) => {
    setDraft(next);
    try {
      if (next) sessionStorage.setItem(key, JSON.stringify(next));
      else sessionStorage.removeItem(key);
    } catch {
      /* Still usable without storage. */
    }
  };
  const start = (actor: string) => change({ actor, first: null, pairs: [], review: false });
  return { draft, start, change };
}
