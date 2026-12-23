// npx tsx scripts/audit-tb.ts
import { TROUBLE_BREWING } from '../src/data/scripts';
import { auditGames } from './audit-games';
auditGames(TROUBLE_BREWING);
