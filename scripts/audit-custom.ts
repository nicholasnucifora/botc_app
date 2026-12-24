// npx tsx scripts/audit-custom.ts
import { playableIds } from '../src/data/scripts/custom';
import { auditGames } from './audit-games';

// A stress test of the entire pool. Real games should normally have a much shorter sheet.
auditGames({ id: 'custom-' + 'a'.repeat(32), name: 'Mixed sheet', characterIds: playableIds });
