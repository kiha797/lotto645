// 먼저 npm run build 를 실행한 뒤 npm test 로 확인합니다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
const s = await import('../dist/ssr/server.mjs');
const draws = JSON.parse(readFileSync(new URL('../data/draws.json', import.meta.url), 'utf8'));
const popularity = s.numberPopularity(draws);
const base = { count: 5, include: [], exclude: [], period: 30, popularity };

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
  for (const method of Object.keys(s.presets.PRESETS)) {
    const rules = s.presets.toRules(s.presets.presetFor(method));
    for (const overlap of [undefined, 0]) {
      const rows = s.lotto.generate(draws, { ...base, method, rules, overlap });
      assert.equal(rows.length, 5, method);
      assert.ok(rows.every(s.lotto.validNumbers), method);
    }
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

test('AI황금비율은 지정한 구간만 만든다', () => {
  const rules = s.presets.toRules(s.presets.presetFor('golden'));
  const previous = draws[0].numbers;
  for (let i = 0; i < 100; i++) {
    for (const r of s.lotto.generate(draws, { ...base, method: 'golden', rules, overlap: 0 })) {
      const odd = r.filter(n => n % 2).length, low = r.filter(n => n <= 22).length, total = r.reduce((a, b) => a + b);
      const pairs = r.filter((n, j) => j && n === r[j - 1] + 1).length;
      const zones = new Set(r.map(n => Math.floor((n - 1) / 10))).size, ends = new Set(r.map(n => n % 10)).size;
      const primes = r.filter(n => [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43].includes(n)).length;
      assert.ok(odd >= 2 && odd <= 4 && low >= 2 && low <= 4 && total >= 111 && total <= 170 && pairs <= 1 && zones >= 3 && zones <= 4 && ends >= 4 && primes <= 3, r.join());
      assert.ok(r.filter(n => previous.includes(n)).length <= 1, r.join());
    }
  }
});

test('저장한 내 기준은 안전하게 읽는다', () => {
  const golden = s.presets.presetFor('golden');
  assert.ok(s.presets.sameConditions(s.presets.readConditions(JSON.parse(JSON.stringify(golden))), golden));
  assert.equal(s.presets.readConditions('x'), null);
  assert.deepEqual(s.presets.readConditions({ oddCounts: ['a', 3], sumMin: '<b>' }).oddCounts, [3]);
});

test('애드센스 코드는 광고 영역이 있는 페이지에만 있다', () => {
  for (const r of s.routes) {
    const html = readFileSync(new URL(`../dist/client/${r.path === '/' ? 'index' : r.path.slice(1)}.html`, import.meta.url), 'utf8');
    assert.equal(html.includes('id="labelpos-adsense-loader"'), html.includes('class="ad ad-'), r.path);
  }
});

test('판매 마감 20:00 이후 저장은 다음 회차', () => {
  assert.equal(s.lotto.salesRound(new Date('2026-11-28T19:59:59+09:00')), 1252);
  assert.equal(s.lotto.salesRound(new Date('2026-11-28T20:00:00+09:00')), 1253);
  assert.equal(s.lotto.salesRound(new Date('2026-11-28T20:46:00+09:00')), 1253);
  assert.equal(s.lotto.salesRound(new Date('2026-11-22T10:00:00+09:00')), 1252);
});

test('한 게임만 다시 뽑기는 고정 번호를 지킨다', () => {
  const rules = s.presets.toRules(s.presets.presetFor('golden'));
  const opts = { ...base, method: 'golden', rules };
  const rows = s.lotto.generate(draws, { ...opts, overlap: 0 });
  for (let i = 0; i < 40; i++) {
    const index = i % 5, pins = rows[index].slice(0, 2);
    const next = s.lotto.reroll(draws, opts, rows, index, pins, true);
    assert.ok(next && s.lotto.validNumbers(next));
    assert.ok(pins.every(n => next.includes(n)));
    assert.notEqual(next.join(), rows[index].join());
    rows[index] = next;
  }
  assert.equal(s.lotto.reroll(draws, opts, rows, 0, rows[0], true), null);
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
