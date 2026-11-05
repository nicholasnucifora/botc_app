import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import type { D1Like, D1ResultLike, D1StatementLike } from '../api';

type Value = string | number | null;

interface Statement extends D1StatementLike {
  execute(): D1ResultLike;
}

/** Cloudflare D1's API on a real SQLite database in memory, with the real migrations applied. */
export function sqliteD1(): D1Like {
  const sqlite = new DatabaseSync(':memory:');
  const migrations = new URL('../../migrations/', import.meta.url);
  for (const file of readdirSync(migrations).sort()) {
    sqlite.exec(readFileSync(new URL(file, migrations), 'utf8'));
  }

  const statement = (sql: string, values: Value[] = []): Statement => ({
    bind: (...bound) => statement(sql, bound),
    first: async <T>() => (sqlite.prepare(sql).get(...values) ?? null) as T | null,
    all: async <T>() => ({ results: sqlite.prepare(sql).all(...values) as T[] }),
    run: async () => sqlite.prepare(sql).run(...values),
    execute: () => {
      if (/^\s*SELECT/i.test(sql)) {
        return { results: sqlite.prepare(sql).all(...values), meta: { changes: 0 } };
      }
      const { changes } = sqlite.prepare(sql).run(...values);
      return { results: [], meta: { changes: Number(changes) } };
    },
  });

  return {
    prepare: (sql) => statement(sql),
    batch: async (statements) => {
      sqlite.exec('BEGIN');
      try {
        const results = statements.map((s) => (s as Statement).execute());
        sqlite.exec('COMMIT');
        return results;
      } catch (err) {
        sqlite.exec('ROLLBACK');
        throw err;
      }
    },
  };
}
