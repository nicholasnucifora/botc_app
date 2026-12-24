import { liveQuery } from 'dexie';
import { useEffect, useState } from 'react';
import { store } from './persistence/db';
import type { LibrarySheet } from '../data/scripts/custom';
import { viewingOnly } from './hostSession';

// The same query picks up writes made here, in another tab and during sync.
export function useScriptLibrary() {
  const [sheets, setSheets] = useState<LibrarySheet[] | null>(null);
  useEffect(() => {
    if (viewingOnly()) return;
    const subscription = liveQuery(() => store.listScripts()).subscribe({
      next: setSheets,
      error: () => setSheets([]),
    });
    return () => subscription.unsubscribe();
  }, []);
  return sheets;
}
