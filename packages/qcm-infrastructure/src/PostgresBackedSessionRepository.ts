import type { Session, SessionRepository } from '@kahin/qcm-domain';
import { InMemorySessionRepository } from './InMemorySessionRepository';
import { getPostgresPool } from './PostgresQuizRepository';

type QueryablePool = {
  query<T = any>(
    text: string,
    params?: unknown[]
  ): Promise<{ rows: T[]; rowCount: number }>;
};

type DbSessionRow = { data: Session };

/** Sessions plus anciennes que ce délai supprimées au démarrage. */
const RETENTION_DAYS = 30;

/**
 * Sessions en mémoire, sauvegardées dans Postgres.
 *
 * La mémoire reste la source de vérité tant que le serveur tourne : les réponses
 * simultanées des participants sont traitées comme avant, sans conflit d'écriture.
 * Chaque `save` déclenche en arrière-plan l'écriture du dernier état dans Postgres.
 * Après un redémarrage (veille Render, redéploiement), une session absente de la
 * mémoire est rechargée depuis Postgres.
 */
export class PostgresBackedSessionRepository implements SessionRepository {
  private readonly cache = new InMemorySessionRepository();
  private readonly writes = new Map<string, Promise<void>>();
  private schemaReady: Promise<void> | null = null;

  constructor(
    private readonly pool: QueryablePool = getPostgresPool(),
    private readonly onError: (error: unknown) => void = (error) =>
      console.error('[sessions] sauvegarde Postgres impossible', error)
  ) {}

  async save(session: Session): Promise<void> {
    await this.cache.save(session);
    this.persistLatest(session.id);
  }

  async getById(id: string): Promise<Session | null> {
    const cached = await this.cache.getById(id);
    if (cached) return cached;
    return this.loadOne('SELECT data FROM quiz_sessions WHERE id = $1', [id]);
  }

  async getByCode(code: string): Promise<Session | null> {
    const cached = await this.cache.getByCode(code);
    if (cached) return cached;
    return this.loadOne(
      'SELECT data FROM quiz_sessions WHERE lower(code) = lower($1) ORDER BY updated_at DESC LIMIT 1',
      [code]
    );
  }

  /** Attend la fin des écritures en cours (tests, arrêt propre). */
  async flush(): Promise<void> {
    await Promise.all(this.writes.values());
  }

  private persistLatest(id: string): void {
    const previous = this.writes.get(id) ?? Promise.resolve();
    const next = previous
      .then(async () => {
        // Écrit l'état courant au moment de l'écriture : les sauvegardes
        // rapprochées se résument à une seule écriture du dernier état.
        const latest = await this.cache.getById(id);
        if (!latest) return;
        await this.ensureSchema();
        await this.pool.query(
          `INSERT INTO quiz_sessions (id, code, data, updated_at)
           VALUES ($1, $2, $3::jsonb, now())
           ON CONFLICT (id) DO UPDATE
             SET code = EXCLUDED.code, data = EXCLUDED.data, updated_at = now()`,
          [latest.id, latest.code, JSON.stringify(latest)]
        );
      })
      .catch(this.onError)
      .finally(() => {
        if (this.writes.get(id) === next) this.writes.delete(id);
      });
    this.writes.set(id, next);
  }

  private async loadOne(
    sql: string,
    params: unknown[]
  ): Promise<Session | null> {
    try {
      await this.ensureSchema();
      const { rows } = await this.pool.query<DbSessionRow>(sql, params);
      if (rows.length === 0) return null;
      const session = reviveSession(rows[0].data);
      await this.cache.save(session);
      return this.cache.getById(session.id);
    } catch (error) {
      this.onError(error);
      return null;
    }
  }

  private ensureSchema(): Promise<void> {
    if (!this.schemaReady) {
      this.schemaReady = (async () => {
        await this.pool.query(`
          CREATE TABLE IF NOT EXISTS quiz_sessions (
            id TEXT PRIMARY KEY,
            code TEXT NOT NULL,
            data JSONB NOT NULL,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
          )`);
        await this.pool.query(
          'CREATE INDEX IF NOT EXISTS quiz_sessions_code_idx ON quiz_sessions (lower(code))'
        );
        await this.pool.query(
          `DELETE FROM quiz_sessions WHERE updated_at < now() - interval '${RETENTION_DAYS} days'`
        );
      })().catch((error) => {
        this.schemaReady = null;
        throw error;
      });
    }
    return this.schemaReady;
  }
}

/** JSON ne connaît pas les dates : on les reconstruit à la lecture. */
export function reviveSession(raw: Session): Session {
  const toDate = (value: unknown) =>
    value === null || value === undefined ? null : new Date(value as string);
  return {
    ...raw,
    questionShownAtTimestamps: raw.questionShownAtTimestamps?.map(toDate),
    participants: raw.participants.map((p) => ({
      ...p,
      joinedAt: new Date(p.joinedAt),
    })),
    answers: raw.answers.map((a) => ({
      ...a,
      answeredAt: new Date(a.answeredAt),
    })),
  };
}
