// 먼저 npm run build 를 실행한 뒤 npm test 로 확인합니다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
const s = await import('../dist/ssr/server.mjs');
const draws = JSON.parse(readFileSync(new URL('../data/draws.json', import.meta.url), 'utf8'));
const popularity = s.numberPopularity(draws);
const base = { count: 5, include: [], exclude: [], noConsecutive: false, period: 30, popularity };

test('당첨 기록은 1회부터 빠짐없고 형식이 맞다', () => {
  assert.equal(draws.at(-1).round, 1);
  assert.equal(draws.length, draws[0].round);
  assert.ok(draws.every(s.lotto.validDraw));
});

test('겹치지 않는 게임의 5등 이상 확률은 8,145,060개 전수 계산과 같다', () => {
  for (const games of [1, 5, 7]) {
    const owner = Array(46).fill(-1);
    for (let i = 0; i < games * 6; i++) owner[i + 1] = Math.floor(i / 6);
    const count = Array(games).fill(0);
    let hit = 0, total = 0, over = 0;
    (function walk(start, k) {
      if (k === 6) { total++; if (over) hit++; return; }
      for (let n = start; n <= 40 + k; n++) {
        const g = owner[n];
        if (g >= 0 && ++count[g] === 3) over++;
        walk(n + 1, k + 1);
        if (g >= 0 && count[g]-- === 3) over--;
      }
    })(1, 0);
    assert.equal(total, 8145060);
    assert.ok(Math.abs(hit / total - s.coverage.coverageDisjoint(games)) < 1e-12, `${games}게임`);
  }
});

test('모든 추천 방식이 올바른 번호를 만든다', () => {
  for (const method of ['smart', 'random', 'balanced', 'hot', 'cold', 'rare', 'spread', 'repeat', 'pattern']) {
    const rows = s.lotto.generate(draws, { ...base, method });
    assert.equal(rows.length, 5, method);
    assert.ok(rows.every(s.lotto.validNumbers), method);
  }
});

test('겹침 없는 5게임은 30개 번호를 쓰고, 나눔 최소는 몰리는 모양을 피한다', () => {
  for (let i = 0; i < 200; i++) {
    const rows = s.lotto.generate(draws, { ...base, method: 'smart', overlap: 0 });
    assert.equal(rows.length, 5);
    assert.equal(new Set(rows.flat()).size, 30);
    for (const r of rows) {
      assert.deepEqual(s.lotto.crowdedReasons(r), []);
      assert.ok(r.reduce((a, n) => a + popularity[n - 1], 0) / 6 <= 1);
    }
  }
});

test('10게임 나눔 최소와 포함·제외 조건', () => {
  let rows = [];
  for (const overlap of [1, 2]) { rows = s.lotto.generate(draws, { ...base, method: 'smart', count: 10, overlap }); if (rows.length === 10) break; }
  assert.equal(rows.length, 10);
  const picked = s.lotto.generate(draws, { ...base, method: 'random', include: [7, 40], exclude: [1, 2, 3], overlap: 0 });
  assert.equal(picked.length, 5);
  assert.ok(picked.every(r => r.includes(7) && r.includes(40) && !r.some(n => n <= 3)));
  assert.equal(s.lotto.generate(draws, { ...base, method: 'smart', include: [1, 2, 3], overlap: 0 }).length, 5);
  assert.equal(s.lotto.generate(draws, { ...base, method: 'smart', exclude: Array.from({ length: 10 }, (_, i) => 36 + i), overlap: 0 }).length > 0, true);
});

test('몰리는 조합 판정', () => {
  assert.ok(s.lotto.crowdedReasons([1, 2, 3, 4, 5, 6]).length);
  assert.ok(s.lotto.crowdedReasons([5, 12, 19, 26, 33, 40]).includes('같은 간격 반복'));
});

test('몰림 지수 검증값: 낮은 쪽의 당첨자가 더 적다', () => {
  const e = s.popularityEvidence(draws);
  assert.ok(e.groups[0].first < e.groups[1].first);
  assert.ok(e.groups[0].third < e.groups[1].third);
});

test('당첨 등수 판정', () => {
  const d = { numbers: [1, 2, 3, 4, 5, 6], bonus: 7 };
  const ranks = [[1, 2, 3, 4, 5, 6], [1, 2, 3, 4, 5, 7], [1, 2, 3, 4, 5, 8], [1, 2, 3, 4, 7, 8], [1, 2, 3, 7, 8, 9], [1, 2, 7, 8, 9, 10]].map(n => s.lotto.rank(n, d).rank);
  assert.deepEqual(ranks, [1, 2, 3, 4, 5, 0]);
});

test('QR 주소 읽기', () => {
  assert.deepEqual(s.parseTicketQr('https://m.dhlottery.co.kr/qr.do?method=winQr&v=1251q141819294045m0102030405061234567890'),
    { round: 1251, games: [[14, 18, 19, 29, 40, 45], [1, 2, 3, 4, 5, 6]] });
  assert.equal(s.parseTicketQr('https://qr.dhlottery.co.kr/?v=0999n031122334445').round, 999);
  assert.equal(s.parseTicketQr('https://example.com/?v=1251q999999999999'), null);
  assert.equal(s.parseTicketQr('https://example.com'), null);
});

test('광고 영역은 공개 페이지에만 있다', () => {
  const html = name => readFileSync(new URL(`../dist/client/${name}.html`, import.meta.url), 'utf8');
  for (const p of ['index', 'check', 'history', 'stats', 'methods', 'probability', 'guides', 'guides/odd-even']) assert.ok(html(p).includes('class="ad ad-'), p);
  for (const p of ['saved', 'privacy', 'terms', 'about', '404']) assert.ok(!html(p).includes('class="ad ad-'), p);
});

test('모든 페이지가 만들어지고 검색 주소가 대표 도메인이다', () => {
  for (const r of s.routes) {
    const file = new URL(`../dist/client/${r.path === '/' ? 'index' : r.path.slice(1)}.html`, import.meta.url);
    const html = readFileSync(file, 'utf8');
    assert.ok(html.includes(`<title>`), r.path);
    assert.ok(!html.includes('chatgpt'), r.path);
    assert.ok(html.includes('name="google-adsense-account" content="ca-pub-'), r.path);
    if (!r.noindex) assert.ok(html.includes(`rel="canonical" href="https://lotto645.labelpos.com${r.path}"`), r.path);
  }
  for (const f of ['404.html', 'sitemap.xml', 'robots.txt', 'ads.txt', 'manifest.webmanifest', 'sw.js', 'icon-192.png', 'data/draws.json']) {
    assert.ok(existsSync(new URL(`../dist/client/${f}`, import.meta.url)), f);
  }
});
