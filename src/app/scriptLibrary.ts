import { liveQuery } from 'dexie';
import { useEffect, useMemo, useState } from 'react';
import { store } from './persistence/db';
import { customScriptSchema, type LibrarySheet } from '../data/scripts/custom';
import { currentHostId, viewingOnly } from './hostSession';
import { sheetSizes } from '../engine/setup/sheets';

export function playableSheet(sheet: LibrarySheet) {
  return customScriptSchema.safeParse(sheet).success && sheetSizes(sheet).length > 0;
}

// The same query picks up writes made here, in another tab and during sync.
export function useScriptLibrary(includeUnavailable = false) {
  const [sheets, setSheets] = useState<LibrarySheet[] | null>(null);
  useEffect(() => {
    if (!currentHostId() || viewingOnly()) return;
    const subscription = liveQuery(() => store.listScripts()).subscribe({
      next: setSheets,
      error: () => setSheets([]),
    });
    return () => subscription.unsubscribe();
  }, []);
  return useMemo(
    () => (includeUnavailable ? sheets : (sheets?.filter(playableSheet) ?? null)),
    [sheets, includeUnavailable],
  );
}
