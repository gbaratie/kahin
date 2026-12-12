import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Session } from '@kahin/qcm-domain';
import { PostgresBackedSessionRepository } from './PostgresBackedSessionRepository.js';

/** Faux pool : garde les lignes `quiz_sessions` en mémoire, comme une base partagée. */
function fakePool() {
  const rows = new Map<string, { code: string; data: unknown }>();
  return {
    rows,
    async query(text: string, params: unknown[] = []) {
      if (text.includes('INSERT INTO quiz_sessions')) {
        const [id, code, json] = params as [string, string, string];
        rows.set(id, { code, data: JSON.parse(json) });
        return { rows: [], rowCount: 1 };
      }
      if (text.includes('WHERE id = $1')) {
        const row = rows.get(params[0] as string);
        return { rows: row ? [{ data: row.data }] : [], rowCount: row ? 1 : 0 };
      }
      if (text.includes('lower(code) = lower($1)')) {
        const code = String(params[0]).toLowerCase();
        const row = [...rows.values()].find(
          (r) => r.code.toLowerCase() === code
        );
        return { rows: row ? [{ data: row.data }] : [], rowCount: row ? 1 : 0 };
      }
      return { rows: [], rowCount: 0 };
    },
  };
}

function sampleSession(): Session {
  return {
    id: 's1',
    quizId: 'q1',
    code: 'ABCD',
    status: 'in_progress',
    currentQuestionIndex: 1,
    questionShownAtTimestamps: [new Date('2026-12-12T10:00:00Z'), null],
    participants: [
      { id: 'p1', name: 'Léa', joinedAt: new Date('2026-12-12T09:59:00Z') },
    ],
    answers: [
      {
        participantId: 'p1',
        questionId: 'qq1',
        choiceId: 'c2',
        answeredAt: new Date('2026-12-12T10:00:05Z'),
      },
    ],
  };
}

describe('PostgresBackedSessionRepository', () => {
  it('retrouve une session après un redémarrage, dates comprises', async () => {
    const pool = fakePool();
    const before = new PostgresBackedSessionRepository(pool);
    await before.save(sampleSession());
    await before.flush();

    const afterRestart = new PostgresBackedSessionRepository(pool);
    const byCode = await afterRestart.getByCode('abcd');
    assert.ok(byCode);
    assert.equal(byCode.currentQuestionIndex, 1);
    assert.ok(byCode.participants[0].joinedAt instanceof Date);
    assert.ok(byCode.answers[0].answeredAt instanceof Date);
    assert.equal(byCode.questionShownAtTimestamps?.[1], null);
    assert.equal(
      byCode.questionShownAtTimestamps?.[0]?.toISOString(),
      '2026-12-12T10:00:00.000Z'
    );
  });

  it('écrit le dernier état quand les sauvegardes se suivent', async () => {
    const pool = fakePool();
    const repo = new PostgresBackedSessionRepository(pool);
    const session = sampleSession();
    for (let i = 0; i < 5; i += 1) {
      await repo.save({ ...session, currentQuestionIndex: i });
    }
    await repo.flush();
    assert.equal(
      (pool.rows.get('s1')?.data as Session).currentQuestionIndex,
      4
    );
  });

  it('reste utilisable si Postgres est indisponible', async () => {
    const errors: unknown[] = [];
    const brokenPool = {
      async query(): Promise<never> {
        throw new Error('connexion refusée');
      },
    };
    const repo = new PostgresBackedSessionRepository(brokenPool, (e) =>
      errors.push(e)
    );
    await repo.save(sampleSession());
    await repo.flush();
    assert.equal((await repo.getById('s1'))?.code, 'ABCD');
    assert.equal(await repo.getById('inconnue'), null);
    assert.ok(errors.length >= 1);
  });
});
