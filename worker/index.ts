/**
 * 화면은 모두 미리 만들어 둔 파일(무료·무제한)로 제공하고,
 * 이 Worker는 /api/* 요청만 처리합니다. 저장소는 D1 lotto645-db 입니다.
 */
import type { D1Database, Fetcher } from '@cloudflare/workers-types';
import { drawDate, expectedRound, salesRound, validDraw, validNumbers, mergeDraws, type Draw, type Ticket } from '../lib/lotto';

type Env = {
  DB: D1Database; ASSETS: Fetcher;
  ADSENSE_CLIENT_ID?: string; ADSENSE_SLOT_SIDEBAR?: string; ADSENSE_SLOT_CONTENT?: string; ADSENSE_ENABLED?: string;
};

export const LIMITS = { dailyWrites: 500, tickets: 300, bodyBytes: 60_000, retryMs: 10 * 60_000, drawNightRetryMs: 2 * 60_000, keepDraws: 60, dailyPicks: 5000, gamesPerPick: 10 };
/** 적중 현황 집계를 시작한 회차 */
const FIRST_PICK_ROUND = 1252;

const json = (body: unknown, status = 200, cache = 'no-store') =>
  Response.json(body, { status, headers: { 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff' } });

// 테이블은 없을 때만 만듭니다. 기존 tickets 테이블과 데이터는 건드리지 않습니다.
let ready: Promise<unknown> | undefined;
function ensureSchema(db: D1Database) {
  ready ??= db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS app_cache (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL, updated INTEGER NOT NULL)'),
    db.prepare('CREATE TABLE IF NOT EXISTS boxes (code_hash TEXT PRIMARY KEY NOT NULL, data TEXT NOT NULL, updated INTEGER NOT NULL)'),
    // 익명 집계용. 보낸 사람을 알 수 있는 값은 저장하지 않으며, 같은 회차의 같은 번호는 한 줄입니다.
    db.prepare('CREATE TABLE IF NOT EXISTS picks (round INTEGER NOT NULL, a INTEGER NOT NULL, b INTEGER NOT NULL, c INTEGER NOT NULL, d INTEGER NOT NULL, e INTEGER NOT NULL, f INTEGER NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (round,a,b,c,d,e,f)) WITHOUT ROWID'),
  ]).catch(e => { ready = undefined; throw e; });
  return ready;
}

/* ---------- 당첨번호 ---------- */
type DrawCache = { draws: Draw[]; checkedAt: number };

async function fetchJson(url: string): Promise<any> {
  const r = await fetch(url, { signal: AbortSignal.timeout(7000) });
  if (!r.ok) throw new Error(`upstream ${r.status}`);
  return r.json();
}
const fromMirror = (d: any): Draw => ({
  round: Number(d.draw_no), date: String(d.date).slice(0, 10), numbers: [...(d.numbers ?? [])].sort((a: number, b: number) => a - b),
  bonus: d.bonus_no, prize: d.divisions?.[0]?.prize, winners: d.divisions?.[0]?.winners,
  sales: d.total_sales_amount || undefined, w3: d.divisions?.[2]?.winners,
});
const fromOfficial = (d: any): Draw => {
  const date = String(d.ltRflYmd);
  return {
    round: Number(d.ltEpsd), date: `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`,
    numbers: [1, 2, 3, 4, 5, 6].map(i => Number(d[`tm${i}WnNo`])).sort((a, b) => a - b), bonus: Number(d.bnsWnNo),
    prize: Number(d.rnk1WnAmt) || undefined, winners: d.rnk1WnNope ?? undefined,
    sales: Number(d.wholEpsdSumNtslAmt) || undefined, w3: d.rnk3WnNope ?? undefined,
  };
};

/** after 회차 이후부터 completed 회차까지를 외부에서 받아옵니다. 공식 결과를 우선합니다. */
async function fetchNewDraws(after: number, completed: number) {
  const gap = [];
  // 방문자의 보관본이 많이 뒤처진 경우에만 회차별로 채웁니다(외부 요청 수 제한).
  for (let r = Math.max(after + 1, completed - 15); r < completed; r++) gap.push(r);
  const results = await Promise.allSettled([
    fetchJson('https://smok95.github.io/lotto/results/latest.json').then(d => [fromMirror(d)]),
    ...gap.map(r => fetchJson(`https://smok95.github.io/lotto/results/${r}.json`).then(d => [fromMirror(d)])),
    fetchJson(`https://www.dhlottery.co.kr/lt645/selectPstLt645InfoNew.do?srchDir=center&srchLtEpsd=${completed}`)
      .then(d => (d?.data?.list ?? []).map(fromOfficial) as Draw[]),
  ]);
  let found: Draw[] = [];
  for (const r of results) {
    if (r.status !== 'fulfilled') continue;
    found = mergeDraws(found, r.value.filter(d => validDraw(d) && d.round <= completed));
  }
  return found;
}

/** 저장해 둔 당첨번호를 읽고, 필요하면 10분 간격으로 새로 받아 저장합니다. */
async function loadDraws(env: Env, after: number, completed: number) {
  let cache: DrawCache = { draws: [], checkedAt: 0 };
  let dbOk = true;
  try {
    await ensureSchema(env.DB);
    const row = await env.DB.prepare("SELECT value FROM app_cache WHERE key = 'draws'").first<{ value: string }>();
    if (row) cache = JSON.parse(row.value);
  } catch (e) { dbOk = false; console.error('draw cache read', e); }

  const have = Math.max(after, cache.draws[0]?.round ?? 0);
  const latestCached = cache.draws.find(d => d.round === completed);
  const incomplete = have < completed || (!!latestCached && !latestCached.prize);
  // 저장본이 방문자 기준보다 최신 구간을 다 덮지 못하면 다시 받습니다.
  const hole = cache.draws.length > 0 && cache.draws[cache.draws.length - 1].round > after + 1;
  // 추첨 후 3시간 동안 새 회차를 기다릴 때는 2분마다, 그 밖에는 10분마다 확인합니다.
  const drawNight = have < completed && Date.now() - drawDate(completed).getTime() < 3 * 60 * 60_000;
  if ((incomplete || hole) && Date.now() - cache.checkedAt > (drawNight ? LIMITS.drawNightRetryMs : LIMITS.retryMs)) {
    const found = await fetchNewDraws(after, completed);
    cache = { draws: mergeDraws(cache.draws, found).slice(0, LIMITS.keepDraws), checkedAt: Date.now() };
    if (dbOk) {
      try {
        await env.DB.prepare("INSERT INTO app_cache (key,value,updated) VALUES ('draws',?1,?2) ON CONFLICT(key) DO UPDATE SET value=?1, updated=?2")
          .bind(JSON.stringify(cache), cache.checkedAt).run();
      } catch (e) { console.error('draw cache write', e); }
    }
  }
  return cache;
}

async function draws(request: Request, env: Env) {
  const after = Number(new URL(request.url).searchParams.get('after'));
  const completed = expectedRound() - 1;
  if (!Number.isInteger(after) || after < 1 || after > completed + 1) return json({ error: 'after 값이 올바르지 않습니다.' }, 400);
  const cache = await loadDraws(env, after, completed);
  const newer = cache.draws.filter(d => d.round > after);
  const latest = Math.max(after, newer[0]?.round ?? 0);
  return json({ draws: newer, latest, stale: latest < completed, checkedAt: cache.checkedAt || null }, 200, 'public, max-age=60');
}

/* ---------- 보관함 백업 (로그인 없이 보관 코드로) ---------- */
const CODE = /^[A-HJ-NP-Z2-9]{16}$/;
async function hashCode(code: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`lotto645:${code}`));
  return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');
}
export function cleanTickets(input: unknown, completed: number): Ticket[] | null {
  if (!Array.isArray(input) || input.length > LIMITS.tickets) return null;
  const out: Ticket[] = [];
  for (const t of input as Ticket[]) {
    if (!t || !validNumbers(t.numbers) || !Number.isInteger(t.round) || t.round < 1 || t.round > completed + 5
      || typeof t.method !== 'string' || t.method.length > 40 || typeof t.id !== 'string' || t.id.length > 64
      || typeof t.created !== 'string' || !/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(t.created)) return null;
    out.push({ id: t.id, numbers: [...t.numbers].sort((a, b) => a - b), round: t.round, created: t.created, method: t.method });
  }
  return out;
}
/** 하루 저장 횟수를 계정 전체에서 제한해 D1 무료 한도를 보호합니다. */
async function takeWriteSlot(db: D1Database) {
  const key = `writes:${new Date().toISOString().slice(0, 10)}`;
  const row = await db.prepare("INSERT INTO app_cache (key,value,updated) VALUES (?1,'1',?2) ON CONFLICT(key) DO UPDATE SET value=CAST(value AS INTEGER)+1, updated=?2 WHERE CAST(value AS INTEGER) < ?3 RETURNING value")
    .bind(key, Date.now(), LIMITS.dailyWrites).first();
  return !!row;
}

async function box(request: Request, env: Env) {
  const code = request.headers.get('x-box-code') ?? '';
  if (!CODE.test(code)) return json({ error: '보관 코드 16자리를 확인해주세요.' }, 400);
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return json({ error: '허용되지 않은 요청입니다.' }, 403);
  try {
    await ensureSchema(env.DB);
    const id = await hashCode(code);
    if (request.method === 'GET') {
      const row = await env.DB.prepare('SELECT data, updated FROM boxes WHERE code_hash = ?').bind(id).first<{ data: string; updated: number }>();
      return row ? json({ tickets: JSON.parse(row.data), updated: row.updated }) : json({ error: '해당 코드의 백업이 없습니다.' }, 404);
    }
    if (request.method === 'DELETE') {
      await env.DB.prepare('DELETE FROM boxes WHERE code_hash = ?').bind(id).run();
      return json({ ok: true });
    }
    if (request.method === 'PUT') {
      const text = await request.text();
      if (text.length > LIMITS.bodyBytes) return json({ error: '백업 용량이 너무 큽니다.' }, 413);
      let body: { tickets?: unknown };
      try { body = JSON.parse(text); } catch { return json({ error: '요청 형식이 올바르지 않습니다.' }, 400); }
      const tickets = cleanTickets(body?.tickets, expectedRound() - 1);
      if (!tickets) return json({ error: `번호 형식을 확인해주세요. 최대 ${LIMITS.tickets}개까지 백업할 수 있습니다.` }, 400);
      if (!(await takeWriteSlot(env.DB))) return json({ error: '오늘 백업 가능한 횟수가 모두 사용되었습니다. 내일 다시 시도해주세요.' }, 429);
      const now = Date.now();
      await env.DB.prepare('INSERT INTO boxes (code_hash,data,updated) VALUES (?1,?2,?3) ON CONFLICT(code_hash) DO UPDATE SET data=?2, updated=?3')
        .bind(id, JSON.stringify(tickets), now).run();
      return json({ ok: true, count: tickets.length, updated: now });
    }
    return json({ error: '지원하지 않는 요청입니다.' }, 405);
  } catch (e) {
    console.error('box', e);
    return json({ error: '백업 서버에 연결하지 못했습니다. 번호는 이 기기에 그대로 있습니다.' }, 503);
  }
}

/* ---------- 익명 적중 현황 ---------- */
const sameOrigin = (request: Request) => {
  const origin = request.headers.get('origin');
  return !origin || origin === new URL(request.url).origin;
};
const upsertAdd = 'INSERT INTO app_cache (key,value,updated) VALUES (?1,?2,?3) ON CONFLICT(key) DO UPDATE SET value=CAST(value AS INTEGER)+?2, updated=?3';

async function picks(request: Request, env: Env) {
  if (!sameOrigin(request)) return json({ error: '허용되지 않은 요청입니다.' }, 403);
  const text = await request.text();
  if (text.length > 2000) return json({ error: '요청이 너무 큽니다.' }, 413);
  let body: { round?: unknown; games?: unknown };
  try { body = JSON.parse(text); } catch { return json({ error: '요청 형식이 올바르지 않습니다.' }, 400); }
  const games = body?.games;
  if (!Array.isArray(games) || !games.length || games.length > LIMITS.gamesPerPick || !games.every(validNumbers)) return json({ error: '번호 형식을 확인해주세요.' }, 400);
  // 서버 시각 기준으로 판매 중인 회차만 받습니다. 마감·추첨 뒤에는 넣을 수 없습니다.
  const now = new Date();
  const round = salesRound(now);
  if (body.round !== round) return json({ error: '판매가 마감된 회차입니다.', round }, 409);
  try {
    await ensureSchema(env.DB);
    const day = `picks:${now.toISOString().slice(0, 10)}`;
    const slot = await env.DB.prepare('INSERT INTO app_cache (key,value,updated) VALUES (?1,?2,?3) ON CONFLICT(key) DO UPDATE SET value=CAST(value AS INTEGER)+?2, updated=?3 WHERE CAST(value AS INTEGER)+?2 <= ?4 RETURNING value')
      .bind(day, games.length, now.getTime(), LIMITS.dailyPicks).first();
    if (!slot) return json({ error: '오늘 집계 접수량이 모두 찼습니다.' }, 429);
    const values = games.map(() => '(?,?,?,?,?,?,?,?)').join(',');
    const params = (games as number[][]).flatMap(g => [round, ...[...g].sort((a, b) => a - b), now.getTime()]);
    const inserted = (await env.DB.prepare(`INSERT OR IGNORE INTO picks (round,a,b,c,d,e,f,created) VALUES ${values}`).bind(...params).run()).meta.changes ?? 0;
    if (inserted) await env.DB.prepare(upsertAdd).bind(`count:${round}`, inserted, now.getTime()).run();
    return json({ ok: true, round, added: inserted });
  } catch (e) {
    console.error('picks', e);
    return json({ error: '집계 서버에 연결하지 못했습니다.' }, 503);
  }
}

type RoundResult = { round: number; total: number; ranks: number[] };

/** 일치 개수 계산은 DB 안에서 한 번에 끝내고, 결과는 저장해 다시 계산하지 않습니다. */
async function scoreRound(db: D1Database, draw: Draw): Promise<RoundResult> {
  const inDraw = (col: string) => `(${col} IN (?1,?2,?3,?4,?5,?6))`;
  const { results } = await db.prepare(`SELECT hits, bonus, COUNT(*) AS n FROM (SELECT ${['a', 'b', 'c', 'd', 'e', 'f'].map(inDraw).join('+')} AS hits, (?7 IN (a,b,c,d,e,f)) AS bonus FROM picks WHERE round = ?8) GROUP BY hits, bonus`)
    .bind(...draw.numbers, draw.bonus, draw.round).all<{ hits: number; bonus: number; n: number }>();
  const ranks = [0, 0, 0, 0, 0];
  let total = 0;
  for (const r of results) {
    total += r.n;
    const place = r.hits === 6 ? 1 : r.hits === 5 && r.bonus ? 2 : r.hits === 5 ? 3 : r.hits === 4 ? 4 : r.hits === 3 ? 5 : 0;
    if (place) ranks[place - 1] += r.n;
  }
  return { round: draw.round, total, ranks };
}

async function results(env: Env) {
  const completed = expectedRound() - 1;
  const open = salesRound();
  const past: number[] = [];
  // 판매 마감 후 추첨 전인 회차(open - 1 > completed)도 포함합니다.
  for (let r = open - 1; r >= FIRST_PICK_ROUND && past.length < 8; r--) past.push(r);
  try {
    await ensureSchema(env.DB);
    const keys = [`count:${open}`, ...past.flatMap(r => [`count:${r}`, `result:${r}`])];
    const { results: rows } = await env.DB.prepare(`SELECT key, value FROM app_cache WHERE key IN (${keys.map(() => '?').join(',')})`).bind(...keys).all<{ key: string; value: string }>();
    const saved = new Map(rows.map(r => [r.key, r.value]));
    const done: RoundResult[] = [];
    const waiting: { round: number; count: number }[] = [];
    let scored = false;
    for (const round of past) {
      const cached = saved.get(`result:${round}`);
      if (cached) { done.push(JSON.parse(cached)); continue; }
      const count = Number(saved.get(`count:${round}`) ?? 0);
      if (!count) continue;
      // 한 번의 요청에서는 한 회차만 계산합니다.
      const draw = round <= completed && !scored ? (await loadDraws(env, round - 1, completed)).draws.find(d => d.round === round) : undefined;
      if (!draw) { waiting.push({ round, count }); continue; }
      scored = true;
      const result = await scoreRound(env.DB, draw);
      await env.DB.prepare('INSERT OR REPLACE INTO app_cache (key,value,updated) VALUES (?1,?2,?3)').bind(`result:${round}`, JSON.stringify(result), Date.now()).run();
      done.push(result);
    }
    return json({ open: { round: open, count: Number(saved.get(`count:${open}`) ?? 0) }, waiting, results: done }, 200, 'public, max-age=60');
  } catch (e) {
    console.error('results', e);
    return json({ error: '적중 현황을 불러오지 못했습니다.' }, 503);
  }
}

/* ---------- 광고 설정 ---------- */
const RESTRICTED = new Set('AT BE BG HR CY CZ DK EE FI FR DE GR HU IS IE IT LV LI LT LU MT NL NO PL PT RO SK SI ES SE GB CH'.split(' '));
function adConfig(request: Request, env: Env) {
  const raw = env.ADSENSE_CLIENT_ID ?? 'ca-pub-2520258098503069';
  const client = /^ca-pub-\d{16}$/.test(raw) ? raw : '';
  const slot = (v: string) => (/^\d{5,20}$/.test(v) ? v : '');
  const country = request.headers.get('cf-ipcountry') ?? (request as Request & { cf?: { country?: string } }).cf?.country;
  return json({
    client,
    slots: { sidebar: slot(env.ADSENSE_SLOT_SIDEBAR ?? '2009598465'), content: slot(env.ADSENSE_SLOT_CONTENT ?? '4595574216') },
    enabled: env.ADSENSE_ENABLED !== 'false' && !!client && !!country && !RESTRICTED.has(country),
  }, 200, 'private, no-store');
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/draws' && request.method === 'GET') return draws(request, env);
    if (pathname === '/api/box') return box(request, env);
    if (pathname === '/api/picks' && request.method === 'POST') return picks(request, env);
    if (pathname === '/api/results' && request.method === 'GET') return results(env);
    if (pathname === '/api/ad-config' && request.method === 'GET') return adConfig(request, env);
    if (pathname.startsWith('/api/')) return json({ error: '없는 주소입니다.' }, 404);
    return env.ASSETS.fetch(request as never) as unknown as Response;
  },
};
