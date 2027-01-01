import {
  DOC_KINDS,
  MAX_DOC_CHARS,
  MAX_DOCS_PER_SYNC,
  PULL_PAGE_SIZE,
  type DocKind,
  type HostInfo,
  type PlayersRequest,
  type SyncDoc,
  type SyncRequest,
  type SyncResponse,
  type ViewRequest,
} from './protocol';

/**
 * The site's API: who's hosting, and backing up each host's saved things. Passwords here keep
 * out trolls and mistakes rather than anyone determined, as agreed for this app, but they're
 * still scrambled because people reuse them.
 *
 * In player mode, anyone can still look at a host's finished games and its players (for
 * the stats), and nothing else: never a game still being played, which would show who's who,
 * and never a prepared bag, which would spoil a game to come. The one thing they can change is
 * the players list's RSVPs and photos: who's coming, and what someone looks like.
 */

/** The part of Cloudflare D1 this uses. */
export interface D1Like {
  prepare(sql: string): D1StatementLike;
  batch(statements: D1StatementLike[]): Promise<D1ResultLike[]>;
}

export interface D1StatementLike {
  bind(...values: Array<string | number | null>): D1StatementLike;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
  run(): Promise<unknown>;
}

export interface D1ResultLike {
  results: unknown[];
  meta: { changes: number };
}

interface HostRow extends HostInfo {
  open_key: string | null;
  salt: string;
  key: string;
}

interface DocRow {
  kind: DocKind;
  id: string;
  updated_at: string;
  deleted: number;
  data: string | null;
  seq: number;
}

class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function handleApi(request: Request, db: D1Like): Promise<Response> {
  try {
    const { method } = request;
    const [resource, hostId, action, ...rest] = new URL(request.url).pathname
      .split('/')
      .filter(Boolean)
      .slice(1);
    if (resource === 'hosts' && rest.length === 0) {
      if (!hostId && method === 'GET') return json({ hosts: await listHosts(db) });
      if (!hostId && method === 'POST') return json(await createHost(db, request), 201);
      if (hostId && !action && method === 'PATCH') {
        return json(await updateHost(db, hostId, request));
      }
      if (hostId && action === 'unlock' && method === 'POST') {
        return json(await unlockHost(db, hostId, request));
      }
      if (hostId && action === 'sync' && method === 'POST') {
        return json(await syncHost(db, hostId, request));
      }
      if (hostId && action === 'view' && method === 'POST') {
        return json(await viewHost(db, hostId, request));
      }
      if (hostId && action === 'players' && method === 'POST') {
        return json(await updatePlayers(db, hostId, request));
      }
    }
    throw new ApiError(404, 'Not found.');
  } catch (err) {
    if (err instanceof ApiError) return json({ error: err.message }, err.status);
    console.error(err);
    return json({ error: 'Something went wrong on the server.' }, 500);
  }
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

async function readBody(request: Request): Promise<Record<string, unknown>> {
  if (Number(request.headers.get('Content-Length') ?? 0) > 8_000_000) {
    throw new ApiError(413, 'Too much to save in one go.');
  }
  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== 'object' || body === null) throw new ApiError(400, 'That made no sense.');
  return body as Record<string, unknown>;
}

function text(value: unknown, label: string, maxLength: number): string {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (!trimmed) throw new ApiError(400, `Please enter a ${label}.`);
  if (trimmed.length > maxLength) throw new ApiError(400, `That ${label} is too long.`);
  return trimmed;
}

function randomId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Capitals and stray spaces don't matter: phones capitalise the first letter by themselves. */
export async function keyFor(password: string, salt: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${salt}:${password.trim().toLowerCase()}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function listHosts(db: D1Like): Promise<HostInfo[]> {
  const { results } = await db
    .prepare(
      'SELECT id, name, hint, open_key IS NOT NULL AS is_open FROM hosts ORDER BY name COLLATE NOCASE',
    )
    .all<HostInfo & { is_open: number }>();
  return results.map(({ id, name, hint, is_open }) => ({
    id,
    name,
    hint,
    ...(is_open === 1 && { open: true }),
  }));
}

async function getHost(db: D1Like, hostId: string): Promise<HostRow> {
  const host = await db
    .prepare('SELECT id, name, hint, salt, key, open_key FROM hosts WHERE id = ?')
    .bind(hostId)
    .first<HostRow>();
  if (!host) throw new ApiError(404, "This host doesn't exist any more.");
  return host;
}

/** Only the management key can change access. An open invitation is for game sync alone. */
async function requireHost(
  db: D1Like,
  hostId: string,
  request: Request,
  scope: 'manage' | 'sync',
): Promise<HostRow> {
  const host = await getHost(db, hostId);
  const header = request.headers.get('Authorization');
  if (scope === 'sync' && host.open_key && header === 'Bearer ' + host.open_key) return host;
  if (header !== `Bearer ${host.key}`) {
    throw new ApiError(401, "This host's password has changed.");
  }
  return host;
}

function nameTaken(err: unknown, name: string): unknown {
  return String(err).includes('UNIQUE')
    ? new ApiError(409, `There's already a host called ${name}.`)
    : err;
}

async function createHost(db: D1Like, request: Request) {
  const body = await readBody(request);
  const name = text(body.name, 'name', 60);
  const open = body.open === true;
  const hint = open ? '' : text(body.hint, 'reminder question', 200);
  const openKey = open ? 'open-' + randomId() : null;
  const id = randomId();
  const salt = randomId();
  // No password means the creating browser holds the only management key.
  const key = open ? randomId() : await keyFor(text(body.password, 'password', 200), salt);
  await db
    .prepare(
      'INSERT INTO hosts (id, name, hint, salt, key, open_key, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    )
    .bind(id, name, hint, salt, key, openKey, new Date().toISOString())
    .run()
    .catch((err: unknown) => {
      throw nameTaken(err, name);
    });
  return { host: { id, name, hint, ...(open && { open }) } satisfies HostInfo, key };
}

async function unlockHost(db: D1Like, hostId: string, request: Request) {
  const host = await getHost(db, hostId);
  const body = await readBody(request);
  if (body.open === true) {
    if (!host.open_key)
      throw new ApiError(
        401,
        'This location now requires a Storyteller password. Go back and choose the location again.',
      );
    return { key: host.open_key };
  }
  const password = text(body.password, 'password', 200);
  const key = await keyFor(password, host.salt);
  if (key !== host.key) throw new ApiError(401, "That's not the password.");
  return { key };
}

/** A new name, reminder or password. A new password locks out every other device. */
async function updateHost(db: D1Like, hostId: string, request: Request) {
  const host = await requireHost(db, hostId, request, 'manage');
  const body = await readBody(request);
  const name = body.name === undefined ? host.name : text(body.name, 'name', 60);
  if (body.open !== undefined && typeof body.open !== 'boolean')
    throw new ApiError(400, 'Choose whether to require a password.');
  const open = body.open ?? (host.open_key !== null && body.password === undefined);
  const openKey = open ? (host.open_key ?? 'open-' + randomId()) : null;
  // A location created open has no password until its creator sets one.
  if (!host.hint && !open && body.password === undefined)
    throw new ApiError(400, 'Please set a password.');
  const hint =
    open && body.password === undefined
      ? host.hint
      : text(body.hint ?? host.hint, 'reminder question', 200);
  const salt = body.password === undefined ? host.salt : randomId();
  const key =
    body.password === undefined
      ? host.key
      : await keyFor(text(body.password, 'password', 200), salt);
  const updated = await db
    .prepare(
      'UPDATE hosts SET name = ?, hint = ?, salt = ?, key = ?, open_key = ? WHERE id = ? AND key = ? AND open_key IS ? RETURNING id',
    )
    .bind(name, hint, salt, key, openKey, hostId, host.key, host.open_key)
    .first<{ id: string }>()
    .catch((err: unknown) => {
      throw nameTaken(err, name);
    });
  if (!updated)
    throw new ApiError(409, 'Location access changed. Reopen the location before trying again.');
  return { host: { id: hostId, name, hint, ...(open && { open }) } satisfies HostInfo, key };
}

function readDoc(value: unknown): SyncDoc {
  const doc = (value ?? {}) as Partial<SyncDoc>;
  const time = typeof doc.updatedAt === 'string' ? Date.parse(doc.updatedAt) : NaN;
  const valid =
    DOC_KINDS.includes(doc.kind as DocKind) &&
    typeof doc.id === 'string' &&
    doc.id.length > 0 &&
    doc.id.length <= 100 &&
    !Number.isNaN(time) &&
    (doc.deleted === true || (doc.deleted === false && typeof doc.data === 'string'));
  if (!valid) throw new ApiError(400, 'That made no sense.');
  return {
    ...(doc.starting === true && doc.kind === 'game' && !doc.deleted && { starting: true }),
    kind: doc.kind as DocKind,
    id: doc.id as string,
    // The same format everywhere, because the latest is worked out by comparing these as text.
    updatedAt: new Date(time).toISOString(),
    deleted: doc.deleted as boolean,
    data: doc.deleted ? null : (doc.data as string),
  };
}

function readSyncRequest(body: Record<string, unknown>): SyncRequest {
  const { device, since, changes } = body as Partial<SyncRequest>;
  if (
    typeof device !== 'string' ||
    device.length === 0 ||
    device.length > 100 ||
    typeof since !== 'number' ||
    !Number.isInteger(since) ||
    since < 0 ||
    !Array.isArray(changes)
  ) {
    throw new ApiError(400, 'That made no sense.');
  }
  if (changes.length > MAX_DOCS_PER_SYNC) throw new ApiError(413, 'Too much to save in one go.');
  return { device, since, changes: changes.map(readDoc) };
}

// Two devices can review the same old game offline. Once the finished game has a
// Storyteller, a stale review must lose the write and receive the saved version.
// The last setup choice counts. Keep this inside the upsert so there is no race.
const recordedStoryteller = (source: 'documents' | 'excluded') => `(
  SELECT json_array(json_extract(value, '$.event.rosterId'), json_extract(value, '$.event.name'))
  FROM json_each(${source}.data, '$.events')
  WHERE type = 'object' AND json_extract(value, '$.event.type') = 'StorytellerSet'
    AND (json_extract(value, '$.event.rosterId') IS NOT NULL OR trim(json_extract(value, '$.event.name')) <> '')
  ORDER BY key DESC LIMIT 1
)`;
const SAVE_DOC = `
  INSERT INTO documents (host_id, kind, id, updated_at, deleted, data, device, seq)
  VALUES (?, ?, ?, ?, ?, ?, ?, (SELECT COALESCE(MAX(seq), 0) + 1 FROM documents WHERE host_id = ?))
  ON CONFLICT (host_id, kind, id) DO UPDATE SET
    updated_at = excluded.updated_at,
    deleted = excluded.deleted,
    data = CASE WHEN excluded.deleted = 1 THEN documents.data ELSE excluded.data END,
    device = excluded.device,
    seq = excluded.seq
  WHERE excluded.updated_at > documents.updated_at
    AND CASE WHEN documents.kind = 'game' AND documents.deleted = 0 AND excluded.deleted = 0
      AND instr(documents.data, '"type":"GameEnded"') > 0
      AND instr(documents.data, '"type":"StorytellerSet"') > 0
      AND instr(excluded.data, '"type":"GameEnded"') > 0
      AND json_valid(documents.data) AND json_valid(excluded.data)
    THEN ${recordedStoryteller('documents')} IS NULL
      OR ${recordedStoryteller('documents')} IS ${recordedStoryteller('excluded')}
    ELSE 1 END`;

// Two Storytellers may both have an empty Home screen. Test and insert in
// one statement, scoped to this host. Existing games (including old duplicates)
// still need ordinary saves, finishes, moves and deletions.
const START_GAME = `
  INSERT OR IGNORE INTO documents (host_id, kind, id, updated_at, deleted, data, device, seq)
  SELECT ?, ?, ?, ?, ?, ?, ?, (SELECT COALESCE(MAX(seq), 0) + 1 FROM documents WHERE host_id = ?)
  WHERE NOT EXISTS (
    SELECT 1 FROM documents g WHERE g.host_id = ? AND g.kind = 'game' AND g.deleted = 0
    AND CASE WHEN json_valid(g.data) THEN NOT EXISTS (
      SELECT 1 FROM json_each(g.data, '$.events') e
      WHERE e.type = 'object' AND json_extract(e.value, '$.event.type') = 'GameEnded'
    ) ELSE 1 END
  )`;

const DOC_COLUMNS = `kind, id, updated_at, deleted,
  CASE WHEN deleted = 1 THEN NULL ELSE data END AS data, seq`;

const toSyncDoc = (row: DocRow): SyncDoc => ({
  kind: row.kind,
  id: row.id,
  updatedAt: row.updated_at,
  deleted: row.deleted === 1,
  data: row.data,
});

async function syncHost(db: D1Like, hostId: string, request: Request): Promise<SyncResponse> {
  await requireHost(db, hostId, request, 'sync');
  const { device, since, changes } = readSyncRequest(await readBody(request));
  const tooBig = changes.filter((doc) => (doc.data?.length ?? 0) > MAX_DOC_CHARS);
  // Finish or delete the previous game in this batch before checking the next one.
  const saving = changes
    .filter((doc) => !tooBig.includes(doc))
    .sort((a, b) => Number(!!a.starting) - Number(!!b.starting));

  // One transaction: saving what's sent, then reading the changes made by other devices.
  const results = await db.batch([
    ...saving.map((doc) =>
      db
        .prepare(doc.starting ? START_GAME : SAVE_DOC)
        .bind(
          hostId,
          doc.kind,
          doc.id,
          doc.updatedAt,
          doc.deleted ? 1 : 0,
          doc.data ?? '',
          device,
          hostId,
          ...(doc.starting ? [hostId] : []),
        ),
    ),
    db
      .prepare('SELECT COALESCE(MAX(seq), 0) AS latest FROM documents WHERE host_id = ?')
      .bind(hostId),
    db
      .prepare(
        `SELECT ${DOC_COLUMNS} FROM documents
         WHERE host_id = ? AND seq > ? AND device <> ? ORDER BY seq LIMIT ?`,
      )
      .bind(hostId, since, device, PULL_PAGE_SIZE),
  ]);
  const latest = (results[saving.length]!.results[0] as { latest: number }).latest;
  const rows = results[saving.length + 1]!.results as DocRow[];
  const hasMore = rows.length === PULL_PAGE_SIZE;

  // A change that lost to a later one: the device needs to hear what it lost to.
  const lost = saving.filter((_, i) => results[i]!.meta.changes === 0);
  const current = await Promise.all(
    lost.map((doc) =>
      db
        .prepare(`SELECT ${DOC_COLUMNS} FROM documents WHERE host_id = ? AND kind = ? AND id = ?`)
        .bind(hostId, doc.kind, doc.id)
        .first<DocRow>(),
    ),
  );
  // A retry whose first response was lost will find its own id already saved.
  const blockedStarts = lost.filter((doc, i) => doc.starting && !current[i]).map((doc) => doc.id);
  const extra = current.filter(
    (row): row is DocRow =>
      row !== null && !rows.some((r) => r.kind === row.kind && r.id === row.id),
  );

  return {
    cursor: hasMore ? rows[rows.length - 1]!.seq : latest,
    hasMore,
    changes: [...rows, ...extra].map(toSyncDoc),
    ...(blockedStarts.length > 0 && { blockedStarts }),
    rejected: tooBig.map(({ kind, id }) => ({ kind, id })),
  };
}

/**
 * What someone without the password may see: the players, and games once they're over (a game
 * still being played would show who's who). Everything else they're told is gone, so a game they
 * saw finish but that's since been reopened disappears for them too. No prepared bags, ever.
 */
const VIEWABLE = `deleted = 0 AND (kind = 'friend' OR instr(data, '"type":"GameEnded"') > 0)`;

async function viewHost(db: D1Like, hostId: string, request: Request): Promise<SyncResponse> {
  await getHost(db, hostId);
  const { since } = (await readBody(request)) as Partial<ViewRequest>;
  if (typeof since !== 'number' || !Number.isInteger(since) || since < 0) {
    throw new ApiError(400, 'That made no sense.');
  }
  const [latest, page] = await db.batch([
    db
      .prepare('SELECT COALESCE(MAX(seq), 0) AS latest FROM documents WHERE host_id = ?')
      .bind(hostId),
    db
      .prepare(
        `SELECT kind, id, updated_at,
           CASE WHEN ${VIEWABLE} THEN 0 ELSE 1 END AS deleted,
           CASE WHEN ${VIEWABLE} THEN data ELSE NULL END AS data, seq
         FROM documents
         WHERE host_id = ? AND seq > ? AND kind IN ('game', 'friend')
         ORDER BY seq LIMIT ?`,
      )
      .bind(hostId, since, PULL_PAGE_SIZE),
  ]);
  const rows = page!.results as DocRow[];
  const hasMore = rows.length === PULL_PAGE_SIZE;
  return {
    cursor: hasMore
      ? rows[rows.length - 1]!.seq
      : (latest!.results[0] as { latest: number }).latest,
    hasMore,
    changes: rows.map(toSyncDoc),
    rejected: [],
  };
}

/** A JSON object, or null if it isn't one. */
function parseObject(text: string | null): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(text ?? '');
    return value && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/**
 * Without the password: saying who's coming, and changing a player's photo. Only for players
 * already on the list, and nothing else about them (not their name), so nobody can be added,
 * renamed or removed this way. A change only wins if it's the latest, like any other.
 */
async function updatePlayers(
  db: D1Like,
  hostId: string,
  request: Request,
): Promise<{ saved: number }> {
  await getHost(db, hostId);
  const { device, changes } = (await readBody(request)) as Partial<PlayersRequest>;
  if (
    typeof device !== 'string' ||
    device.length === 0 ||
    device.length > 100 ||
    !Array.isArray(changes)
  ) {
    throw new ApiError(400, 'That made no sense.');
  }
  if (changes.length > MAX_DOCS_PER_SYNC) throw new ApiError(413, 'Too much to save in one go.');
  let saved = 0;
  for (const doc of changes.map(readDoc)) {
    if (doc.kind !== 'friend' || doc.deleted || (doc.data?.length ?? 0) > MAX_DOC_CHARS) continue;
    const sent = parseObject(doc.data);
    const row = await db
      .prepare(
        "SELECT data FROM documents WHERE host_id = ? AND kind = 'friend' AND id = ? AND deleted = 0",
      )
      .bind(hostId, doc.id)
      .first<{ data: string }>();
    const current = row && parseObject(row.data);
    if (!sent || !current) continue;
    const next = { ...current };
    if (typeof sent.active === 'boolean') next.active = sent.active;
    if (typeof sent.photo === 'string' && sent.photo.startsWith('data:image/')) {
      next.photo = sent.photo;
    }
    await db
      .prepare(SAVE_DOC)
      .bind(hostId, 'friend', doc.id, doc.updatedAt, 0, JSON.stringify(next), device, hostId)
      .run();
    saved++;
  }
  return { saved };
}
