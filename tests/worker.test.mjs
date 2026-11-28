// 서버(worker)를 메모리 DB와 가짜 시각으로 돌려 저장 → 마감 → 추첨 → 집계 과정을 확인합니다.
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
await build({ root, configFile: false, logLevel: 'error', publicDir: false, build: { ssr: 'worker/index.ts', outDir: 'dist/test-worker', rollupOptions: { output: { entryFileNames: 'worker.mjs' } } } });
const worker = (await import(pathToFileURL(`${root}dist/test-worker/worker.mjs`).href)).default;

/** D1 과 같은 모양의 메모리 DB */
function fakeD1() {
  const db = new DatabaseSync(':memory:');
  const statement = (sql, params = []) => ({
    bind: (...p) => statement(sql, p),
    first: async () => db.prepare(sql).get(...params) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...params) }),
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...params).changes) } }),
  });
  return { db, prepare: sql => statement(sql), batch: async list => Promise.all(list.map(s => s.run())) };
}

const DRAW = { draw_no: 1252, date: '2026-11-28T00:00:00Z', numbers: [3, 11, 19, 27, 35, 43], bonus_no: 7, divisions: [{ prize: 2000000000, winners: 10 }] };

test('익명 적중 현황: 마감 전 저장만 받고 추첨 후 등수를 집계한다', async () => {
  const DB = fakeD1();
  const env = { DB, ASSETS: { fetch: async () => new Response('asset') } };
  const call = async (path, init) => {
    const r = await worker.fetch(new Request(`https://lotto645.labelpos.com${path}`, init), env);
    return { status: r.status, body: await r.json() };
  };
  const send = (round, games, headers = {}) => call('/api/picks', { method: 'POST', headers, body: JSON.stringify({ round, games }) });
  mock.method(globalThis, 'fetch', async url => (String(url).endsWith('latest.json') ? Response.json(DRAW) : new Response('', { status: 404 })));
  mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-11-28T19:30:00+09:00') });

  const games = [
    [3, 11, 19, 27, 35, 43], // 1등
    [3, 11, 19, 27, 35, 7], // 2등
    [3, 11, 19, 27, 35, 44], // 3등
    [3, 11, 19, 27, 1, 2], // 4등
    [43, 35, 27, 1, 2, 4], // 5등
    [1, 2, 4, 5, 6, 8], // 낙첨
  ];
  assert.deepEqual((await send(1252, games)).body, { ok: true, round: 1252, added: 6 });
  assert.equal((await send(1252, [[43, 35, 27, 19, 11, 3]])).body.added, 0, '같은 번호는 한 번만');
  assert.equal((await send(1251, [[1, 2, 3, 4, 5, 6]])).status, 409, '지난 회차 거절');
  assert.equal((await send(1252, [[1, 1, 3, 4, 5, 6]])).status, 400);
  assert.equal((await send(1252, Array(11).fill([1, 2, 3, 4, 5, 6]))).status, 400);
  assert.equal((await send(1252, games, { origin: 'https://evil.example' })).status, 403);

  let r = (await call('/api/results')).body;
  assert.deepEqual(r, { open: { round: 1252, count: 6 }, waiting: [], results: [] });

  mock.timers.setTime(Date.parse('2026-11-28T20:10:00+09:00'));
  assert.equal((await send(1252, [[9, 10, 12, 13, 14, 15]])).status, 409, '마감 후 거절');
  assert.equal((await send(1253, [[9, 10, 12, 13, 14, 15]])).body.added, 1);
  r = (await call('/api/results')).body;
  assert.deepEqual(r.waiting, [{ round: 1252, count: 6 }]);

  mock.timers.setTime(Date.parse('2026-11-28T21:30:00+09:00'));
  r = (await call('/api/results')).body;
  assert.deepEqual(r.results, [{ round: 1252, total: 6, ranks: [1, 1, 1, 1, 1] }]);
  assert.deepEqual(r.open, { round: 1253, count: 1 });
  assert.deepEqual(r.waiting, []);
  assert.deepEqual((await call('/api/results')).body.results, r.results, '저장한 결과를 다시 사용');

  // 하루 접수 한도
  DB.db.prepare("UPDATE app_cache SET value = '4999' WHERE key = 'picks:2026-11-28'").run();
  assert.equal((await send(1253, [[1, 2, 3, 4, 5, 6], [1, 2, 3, 4, 5, 8]])).status, 429);
  assert.equal((await send(1253, [[1, 2, 3, 4, 5, 6]])).status, 200);

  mock.timers.reset();
  mock.restoreAll();
});
