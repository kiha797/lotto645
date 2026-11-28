import { useEffect, useMemo, useRef, useState } from 'react';
import { LiveHero } from '../components/live';
import { useRoll } from '../components/motion';
import { Bookmark, Check, ChevronRight, Copy, Pin, RefreshCw, RotateCcw, Share2, SlidersHorizontal, Sparkles } from 'lucide-react';
import { matchesRules, metrics, patternFrequency, patternHistory, TOTAL, type PatternKey } from '../../lib/analysis';
import { NO_CONDITIONS, pickConditions, presetFor, readConditions, sameConditions, toRules, type Conditions, type Filters } from '../../lib/presets';
import { coverageDisjoint, coverageRandom } from '../../lib/coverage';
import { generate, odd, reroll, salesRound, stats, sum, type Draw } from '../../lib/lotto';
import { comboIndex, crowdLabel } from '../../lib/popularity';
import { sameTicket, saveTickets, useBox, useData, useDraws } from '../data';
import { AdSlot } from '../components/ads';
import { PageReading } from '../components/content';
import { MyResultBanner, SiteResults } from '../components/results';
import { Ball, Balls, copyText, NumberGrid, Segmented, Switch, toast } from '../components/ui';

export const METHODS: [string, string, string][] = [
  ['golden', 'AI황금비율', '과거에 자주 보인 구간을 상세 조건으로 미리 골라 둡니다. 보기 좋은 모양을 고르는 기준이며 당첨확률은 같습니다.'],
  ['smart', '나눔 최소', '많은 사람이 고르는 번호와 모양을 피합니다. 당첨확률은 같고, 당첨됐을 때 나눌 사람이 적도록 고르는 방식입니다.'],
  ['random', '완전 랜덤', '1~45에서 모두 같은 비중으로 고릅니다.'],
  ['balanced', '균형', '홀수 2~4개, 합계 100~180 조건을 선택합니다.'],
  ['hot', '자주 나온', '선택한 기간에 많이 나온 번호의 비중을 높입니다.'],
  ['cold', '안 나온', '오래 나오지 않은 번호의 비중을 높입니다.'],
  ['rare', '낮은 빈도', '선택한 기간에 적게 나온 번호의 비중을 높입니다.'],
  ['spread', '번호대 분산', '네 번호대 이상에 걸치는 조건을 선택합니다.'],
  ['repeat', '직전 중복 1개', '직전 회차 본번호와 한 개 겹치는 조건을 선택합니다.'],
  ['pattern', '복합 패턴', '홀짝·합계·AC·끝수·번호대 조건을 함께 선택합니다.'],
];
const NO_FILTERS: Filters = { ...NO_CONDITIONS, include: [], exclude: [] };
type ListKey = Exclude<keyof Conditions, 'sumMin' | 'sumMax'>;
const PATTERNS: [ListKey, string, number[], PatternKey | undefined, (v: number) => string][] = [
  ['oddCounts', '홀 : 짝', [0, 1, 2, 3, 4, 5, 6], 'odd', v => `${v}:${6 - v}`],
  ['pairCounts', '연속번호 쌍', [0, 1, 2, 3], 'pairs', v => (v === 3 ? '3쌍+' : `${v}쌍`)],
  ['lowCounts', '저 : 고 (1~22 : 23~45)', [0, 1, 2, 3, 4, 5, 6], 'low', v => `${v}:${6 - v}`],
  ['repeatCounts', '직전 회차 중복', [0, 1, 2, 3, 4, 5, 6], 'repeat', v => `${v}개`],
  ['zoneCounts', '번호대 개수', [1, 2, 3, 4, 5], 'zones', v => `${v}구간`],
  ['endCounts', '끝수 종류', [2, 3, 4, 5, 6], 'ends', v => `${v}종류`],
  ['primeCounts', '소수 개수', [0, 1, 2, 3, 4, 5, 6], 'prime', v => `${v}개`],
  ['acValues', 'AC 값', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 'ac', v => String(v)],
  ['sharedCounts', '게임끼리 공유 개수', [0, 1, 2, 3, 4, 5], undefined, v => `${v}개`],
];
const conditionCount = (c: Conditions) => PATTERNS.filter(([key]) => c[key].length).length + (c.sumMin || c.sumMax ? 1 : 0);
/** 지금 선택된 조건을 한 줄씩 짧게 보여줍니다. */
function describe(f: Filters) {
  const out = PATTERNS.filter(([key]) => f[key].length).map(([key, label, , , format]) => `${label.split(' (')[0]} ${[...f[key]].sort((a, b) => a - b).map(format).join(' · ')}`);
  if (f.sumMin || f.sumMax) out.unshift(`합계 ${f.sumMin || 21}~${f.sumMax || 255}`);
  if (f.include.length) out.push(`꼭 넣기 ${f.include.join(', ')}`);
  if (f.exclude.length) out.push(`빼기 ${f.exclude.join(', ')}`);
  return out;
}

/** 뽑힌 한 게임. 번호를 누르면 고정되고, 다시 뽑기를 누르면 나머지만 바뀝니다. */
function GameBalls({ numbers, token, delay, pins, onPin }: { numbers: number[]; token: string; delay: number; pins: number[]; onPin: (n: number) => void }) {
  const { values, spinning } = useRoll(numbers, token, delay, pins);
  return <span className="balls pins" role="group" aria-label={`번호 ${numbers.join(', ')}`}>
    {values.map((n, i) => { const held = pins.includes(numbers[i]);
      return <button type="button" key={i} aria-pressed={held} aria-label={`${numbers[i]}번 ${held ? '고정 해제' : '고정'}`} onClick={() => onPin(numbers[i])}><Ball n={n} rolling={spinning[i]} /></button>; })}
  </span>;
}

function FilterPanel({ f, set, draws }: { f: Filters; set: (f: Filters) => void; draws: Draw[] }) {
  const [mode, setMode] = useState<'include' | 'exclude'>('include');
  const rows = useMemo(() => patternHistory(draws, draws.length), [draws]);
  const matched = useMemo(() => {
    const rules = toRules(f);
    const usable = f.repeatCounts.length ? rows.filter(r => r.hasPrevious) : rows;
    const hits = usable.filter((r, i) => matchesRules(r.draw.numbers, draws[i + 1]?.numbers ?? [], rules) && f.include.every(n => r.draw.numbers.includes(n))
      && f.exclude.every(n => !r.draw.numbers.includes(n))).length;
    return { hits, total: usable.length };
  }, [rows, draws, f]);
  const pick = (n: number) => {
    const other = mode === 'include' ? 'exclude' : 'include';
    const has = f[mode].includes(n);
    if (!has && mode === 'include' && f.include.length >= 6) return toast('꼭 넣을 번호는 6개까지입니다.');
    if (!has && mode === 'exclude' && f.exclude.length >= 39) return toast('최소 6개 번호는 남겨야 합니다.');
    set({ ...f, [mode]: has ? f[mode].filter(x => x !== n) : [...f[mode], n].sort((a, b) => a - b), [other]: f[other].filter(x => x !== n) });
  };
  return <div className="filters">
    <div className="row between"><b>번호 지정</b>
      <Segmented label="누를 때 동작" value={mode} onChange={setMode} options={[['include', `꼭 넣기 ${f.include.length || ''}`], ['exclude', `빼기 ${f.exclude.length || ''}`]]} /></div>
    <NumberGrid state={n => (f.include.includes(n) ? 'on' : f.exclude.includes(n) ? 'off' : '')} onPick={pick} />
    <div className="row fields">
      <label>합계 최소<input type="number" inputMode="numeric" min={21} max={255} placeholder="21" value={f.sumMin} onChange={e => set({ ...f, sumMin: e.target.value })} /></label>
      <label>합계 최대<input type="number" inputMode="numeric" min={21} max={255} placeholder="255" value={f.sumMax} onChange={e => set({ ...f, sumMax: e.target.value })} /></label>
    </div>
    <p className="muted small">같은 항목에서 고른 값은 “또는”, 항목끼리는 “그리고”입니다. 아무것도 안 고른 항목은 제한이 없습니다. 아래 비율은 {rows.length.toLocaleString()}개 회차의 과거 기록이며 당첨확률이 아닙니다.</p>
    {PATTERNS.map(([key, label, values, metric, format]) => {
      const selected = f[key];
      return <fieldset key={key}><legend>{label}</legend><div className="chips">
        {values.map(v => { const c = metric ? patternFrequency(rows, metric, v) : null;
          return <button type="button" key={v} aria-pressed={selected.includes(v)}
            onClick={() => set({ ...f, [key]: selected.includes(v) ? selected.filter(x => x !== v) : [...selected, v] })}>
            {format(v)}{c && <small>{c.total ? ((c.count / c.total) * 100).toFixed(c.count / c.total < 0.1 ? 1 : 0) : 0}%</small>}</button>; })}
      </div></fieldset>;
    })}
    <div className="row between summary" aria-live="polite">
      <span>이 조건에 맞았던 과거 당첨번호 <b>{matched.hits.toLocaleString()} / {matched.total.toLocaleString()}회</b></span>
      <button type="button" className="btn ghost" onClick={() => set(NO_FILTERS)}><RotateCcw size={14} />모두 해제</button>
    </div>
  </div>;
}

type Result = { rows: number[][]; round: number; method: string; label: string; previous: number[]; overlap?: number; stamp: number; pins: number[][]; turns: number[] };

export function Home() {
  const { popularity } = useData();
  const { draws, status } = useDraws();
  const { tickets } = useBox();
  const [method, setMethod] = useState('golden');
  const [mine, setMine] = useState<Record<string, Conditions>>({});
  const [count, setCount] = useState(5);
  const [spread, setSpread] = useState(true);
  const [period, setPeriod] = useState(30);
  const [filters, setFilters] = useState<Filters>({ ...NO_FILTERS, ...presetFor('golden') });
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [restored, setRestored] = useState(false);

  useEffect(() => {
    let chosen = 'golden';
    const saved: Record<string, Conditions> = {};
    try {
      for (const [id, value] of Object.entries(JSON.parse(localStorage.getItem('lotto-presets') ?? '{}'))) {
        const c = readConditions(value);
        if (c) saved[id] = c;
      }
      const v = JSON.parse(localStorage.getItem('lotto-options-v2') ?? '{}');
      if (METHODS.some(m => m[0] === v.method)) chosen = v.method;
      if ([1, 3, 5, 10].includes(v.count)) setCount(v.count);
      if (typeof v.spread === 'boolean') setSpread(v.spread);
    } catch { /* 저장값이 깨졌으면 기본값 사용 */ }
    const q = new URLSearchParams(location.search).get('method');
    if (q && METHODS.some(m => m[0] === q)) chosen = q;
    setMine(saved);
    setMethod(chosen);
    // 통계의 "이 번호 넣고 뽑기"에서 넘어온 경우
    const wanted = Number(new URLSearchParams(location.search).get('include'));
    const include = Number.isInteger(wanted) && wanted >= 1 && wanted <= 45 ? [wanted] : [];
    setFilters({ ...NO_FILTERS, ...(saved[chosen] ?? presetFor(chosen)), include });
    setRestored(true);
  }, []);
  useEffect(() => { if (restored) localStorage.setItem('lotto-options-v2', JSON.stringify({ method, count, spread })); }, [restored, method, count, spread]);

  const baseline = mine[method] ?? presetFor(method);
  const changed = !sameConditions(pickConditions(filters), baseline);
  /** 추천 방식을 누르면 그 방식의 조건(내 기준이 있으면 내 기준)이 선택됩니다. 직접 누른 번호는 유지합니다. */
  const choose = (id: string) => {
    setMethod(id);
    setFilters(f => ({ ...(mine[id] ?? presetFor(id)), include: f.include, exclude: f.exclude }));
  };
  const keepMine = (next: Record<string, Conditions>, message: string) => {
    try { localStorage.setItem('lotto-presets', JSON.stringify(next)); } catch { return toast('저장 공간이 없어 저장하지 못했습니다.'); }
    setMine(next); toast(message);
  };
  const saveMine = () => keepMine({ ...mine, [method]: pickConditions(filters) }, '내 기준으로 저장했습니다. 다음에도 이 조건이 선택됩니다.');
  const resetMine = () => {
    const next = { ...mine };
    delete next[method];
    keepMine(next, '기본 조건으로 되돌렸습니다.');
    setFilters(f => ({ ...presetFor(method), include: f.include, exclude: f.exclude }));
  };

  function make(quiet = false) {
    const rules = toRules(filters);
    if ((rules.sumMin ?? 21) > (rules.sumMax ?? 255)) return toast('합계 최소가 최대보다 큽니다.');
    const base = { method, count, include: filters.include, exclude: filters.exclude, period, rules, popularity };
    // 겹침 없음부터 시도하고, 불가능하면 한 개씩 허용합니다.
    const tries = spread && count > 1 && !filters.sharedCounts.length ? [0, 1, 2, undefined] : [undefined];
    let rows: number[][] = [], overlap: number | undefined;
    for (const t of tries) {
      if (t === 0 && count * (6 - filters.include.length) > 45 - filters.include.length - filters.exclude.length) continue;
      const out = generate(draws, { ...base, overlap: t });
      if (out.length > rows.length) { rows = out; overlap = t; }
      if (rows.length === count) break;
    }
    if (!rows.length) return toast('조건에 맞는 조합이 없습니다. 조건을 줄여주세요.');
    setResult({ rows, round: salesRound(), method, label: METHODS.find(m => m[0] === method)![1], previous: draws[0].numbers,
      overlap, stamp: Date.now(), pins: rows.map(() => []), turns: rows.map(() => 0) });
    if (!quiet) navigator.vibrate?.(12);
    if (rows.length < count) toast(`조건에 맞는 ${rows.length}게임만 만들었습니다.`);
    else if (!quiet && tries[0] === 0 && overlap !== 0) toast('번호를 완전히 안 겹치게 할 수 없어 일부 겹침을 허용했습니다.');
  }
  // 처음 방문하면 전체 기록을 받은 뒤 바로 번호를 보여줍니다.
  const first = useRef(true);
  useEffect(() => {
    if (!restored || status === 'loading' || !first.current) return;
    first.current = false;
    if (!result) make(true);
  }, [restored, status]); // eslint-disable-line react-hooks/exhaustive-deps

  const pin = (i: number, n: number) => {
    if (!result) return;
    const held = result.pins[i];
    if (!held.includes(n) && held.length >= 5) return toast('한 게임에서 5개까지 고정할 수 있습니다.');
    setResult({ ...result, pins: result.pins.map((p, j) => (j !== i ? p : held.includes(n) ? held.filter(x => x !== n) : [...held, n])) });
  };
  const again = (i: number) => {
    if (!result) return;
    const next = reroll(draws, { method, count: 1, include: filters.include, exclude: filters.exclude, period, rules: toRules(filters), popularity },
      result.rows, i, result.pins[i], spread);
    if (!next) return toast('고정한 번호와 조건에 맞는 다른 조합이 없습니다.');
    navigator.vibrate?.(8);
    setResult({ ...result, rows: result.rows.map((r, j) => (j === i ? next : r)), turns: result.turns.map((t, j) => (j === i ? t + 1 : t)), method, label: METHODS.find(m => m[0] === method)![1] });
  };

  // 화면을 켜 둔 채 판매가 마감되면 다음 회차용으로 저장합니다.
  const saveRound = result ? Math.max(result.round, salesRound()) : 0;
  const save = (rows: number[][]) => {
    if (!result) return;
    const round = Math.max(result.round, salesRound());
    const n = saveTickets(rows, round, result.label);
    toast(n < 0 ? '보관함이 가득 찼습니다.' : n === 0 ? '이미 저장한 번호입니다.' : `${n}게임을 ${round}회용으로 저장했습니다.`);
  };
  const asText = () => result ? `로또 ${saveRound}회\n` + result.rows.map((r, i) => `${String.fromCharCode(65 + i)}  ${r.map(n => String(n).padStart(2, '0')).join(' ')}`).join('\n') : '';
  const share = async () => {
    if (navigator.share) { try { await navigator.share({ title: '로또노트', text: asText(), url: location.origin }); } catch { /* 사용자가 닫음 */ } }
    else copyText(asText());
  };

  const s = useMemo(() => stats(draws, period), [draws, period]);
  const hot = [...s].sort((a, b) => b.count - a.count || a.n - b.n).slice(0, 5);
  const cold = [...s].sort((a, b) => b.gap - a.gap || a.n - b.n).slice(0, 5);
  const games = result?.rows.length ?? count;
  // 번호가 하나도 안 겹치면 어떤 조건으로 골랐든 같은 확률입니다.
  const exact = !!result && games <= 7 && result.rows.every((r, i) => result.rows.slice(i + 1).every(o => !r.some(n => o.includes(n))));

  return <>
    <h1 className="sr-only">로또 6/45 번호 추천과 당첨 확인</h1>
    <MyResultBanner />
    <LiveHero />
    {status === 'offline' && <p className="notice">최신 결과 연결이 지연되어 {draws[0].round}회까지의 자료를 표시합니다.</p>}
    <div className="main-grid">
      <section className="card generator" id="generator">
        <div className="card-head"><h2>번호 뽑기</h2>{result && <span className="tag">{saveRound}회용</span>}</div>
        <div className="chips methods" role="group" aria-label="추천 방식">
          {METHODS.map(([id, label]) => <button type="button" key={id} aria-pressed={method === id} onClick={() => choose(id)}>{(id === 'golden' || id === 'smart') && <Sparkles size={14} />}{label}{mine[id] && <small>내 기준</small>}</button>)}
        </div>
        <p className="hint">{METHODS.find(m => m[0] === method)![2]} <a href="/methods">계산법</a></p>
        <div className="applied" aria-live="polite">
          <div className="row between"><b>{changed ? '선택한 조건 (바꿈)' : mine[method] ? '선택한 조건 (내 기준)' : '선택한 조건'}</b>
            <button type="button" className="link" onClick={() => setOpen(!open)}>{open ? '접기' : '조건 바꾸기'}</button></div>
          {describe(filters).length ? <ul>{describe(filters).map(text => <li key={text}>{text}</li>)}</ul>
            : <p>{method === 'smart' ? '나눔 최소 전용 규칙을 적용합니다. 상세 조건을 더할 수 있습니다.' : '제한 없음'}</p>}
          {(changed || mine[method]) && <div className="row">
            {changed && <button type="button" className="btn primary" onClick={saveMine}>내 기준으로 저장</button>}
            <button type="button" className="btn" onClick={resetMine}>기본값으로</button>
          </div>}
        </div>
        {['hot', 'cold', 'rare'].includes(method) && <div className="row between"><b>통계 기간</b><Segmented label="통계 기간" value={period} onChange={setPeriod} options={[[10, '10회'], [30, '30회'], [50, '50회']]} /></div>}
        <div className="row between"><b>게임 수</b><Segmented label="게임 수" value={count} onChange={setCount} options={[[1, '1'], [3, '3'], [5, '5'], [10, '10']]} /></div>
        {count > 1 && <Switch checked={spread} onChange={setSpread} hint={count > 7 ? '8게임부터는 겹침을 가장 적게 만듭니다.' : '5등 이상이 하나라도 나올 확률이 조금 올라갑니다.'}>게임끼리 번호 안 겹치게</Switch>}
        <button type="button" className="btn ghost wide" aria-expanded={open} onClick={() => setOpen(!open)}><SlidersHorizontal size={15} />상세 조건{conditionCount(filters) > 0 && <em>{conditionCount(filters)}</em>}</button>
        {open && <FilterPanel f={filters} set={setFilters} draws={draws} />}
        <button type="button" className="btn primary big" onClick={() => make()}><Sparkles size={18} />번호 뽑기</button>

        <ol className="results" aria-live="polite">
          {!result && <li className="placeholder">번호를 준비하고 있습니다.</li>}
          {result?.rows.map((ns, i) => {
            const saved = tickets.some(t => sameTicket(t, ns, saveRound));
            const m = metrics(ns, result.previous);
            const held = result.pins[i];
            return <li key={`${result.stamp}-${i}`} style={{ animationDelay: `${i * 70}ms` }}>
              <i>{String.fromCharCode(65 + i)}</i>
              <div><GameBalls numbers={ns} token={`${result.stamp}-${result.turns[i]}`} delay={result.turns[i] ? 0 : i * 130} pins={held} onPin={n => pin(i, n)} />
                <p><span className={`crowd c-${crowdLabel(comboIndex(ns, popularity))}`}>몰림 {crowdLabel(comboIndex(ns, popularity))}</span>
                  <span>합 {m.sum}</span><span>홀짝 {odd(ns)}:{6 - odd(ns)}</span><span>AC {m.ac}</span>{held.length > 0 && <span className="held"><Pin size={11} />{held.length}개 고정</span>}</p></div>
              <button type="button" className="icon" onClick={() => again(i)} aria-label={`${String.fromCharCode(65 + i)}게임 다시 뽑기`} title="이 게임만 다시 뽑기"><RefreshCw size={17} key={result.turns[i]} className={result.turns[i] ? 'turned' : ''} /></button>
              <button type="button" className={`icon${saved ? ' done' : ''}`} onClick={() => save([ns])} disabled={saved} aria-label={saved ? '저장됨' : '이 게임 저장'}>{saved ? <Check size={18} /> : <Bookmark size={18} />}</button>
            </li>;
          })}
        </ol>
        {result && <>
          <p className="muted small tip"><Pin size={13} />번호를 누르면 고정됩니다. ↻ 를 누르면 나머지 번호만 다시 뽑습니다.</p>
          <div className="actions">
            <button type="button" className="btn primary" onClick={() => save(result.rows)}><Bookmark size={15} />모두 저장</button>
            <button type="button" className="btn" onClick={() => copyText(asText())}><Copy size={15} />복사</button>
            <button type="button" className="btn" onClick={share}><Share2 size={15} />공유</button>
          </div>
          <div className="odds">
            <div><span>1등 확률 ({games}게임)</span><b>{Math.round(TOTAL / games).toLocaleString()}분의 1</b><small>어떤 방식으로 골라도 같습니다.</small></div>
            <div><span>5등 이상이 하나라도</span><b>{((exact ? coverageDisjoint(games) : coverageRandom(1)) * 100).toFixed(2)}%{!exact && games > 1 && <u> / 1게임</u>}</b>
              <small>{exact && games > 1 ? `겹침을 신경 쓰지 않은 무작위 ${games}게임 평균은 ${(coverageRandom(games) * 100).toFixed(2)}%`
                : games > 1 ? '번호가 겹치거나 8게임 이상인 묶음은 정확한 값을 따로 계산하지 않습니다.' : '3개 이상 맞을 확률'}</small></div>
          </div>
        </>}
      </section>
      <aside className="side">
        <section className="card why">
          <h2>나눔 최소는 무엇이 다른가요?</h2>
          <Compare />
          <a href="/methods#smart">검증 방법 보기<ChevronRight size={14} /></a>
        </section>
        <section className="card"><div className="card-head"><h2>자주 나온 번호</h2><span className="muted">최근 {period}회</span></div>
          <ul className="numstats">{hot.map(x => <li key={x.n}><Ball n={x.n} size="sm" /><span>{x.count}회</span></li>)}</ul>
          <div className="card-head"><h2>오래 안 나온 번호</h2></div>
          <ul className="numstats">{cold.map(x => <li key={x.n}><Ball n={x.n} size="sm" /><span>{x.gap}회째</span></li>)}</ul>
          <p className="muted small">나온 횟수와 상관없이 다음 회차에 나올 확률은 같습니다.</p>
        </section>
        <AdSlot placement="sidebar" />
      </aside>
    </div>
    <SiteResults />
    <AdSlot />
    <PageReading view="home" />
  </>;
}

function Compare() {
  const { evidence } = useData();
  if (!evidence) return <p>많은 사람이 고르는 번호를 피해 당첨금을 나눌 가능성을 줄이려는 방식입니다. 당첨확률은 같습니다.</p>;
  const [low, high] = evidence.groups;
  return <>
    <p>당첨확률은 같습니다. 다만 {evidence.testRounds[1] - evidence.testRounds[0] + 1}개 회차 검증에서 1등 당첨자 수가 이렇게 달랐습니다.</p>
    <div className="compare"><div><b>{low.first.toFixed(2)}배</b><span>덜 고르는 번호</span></div><div><b>{high.first.toFixed(2)}배</b><span>많이 고르는 번호</span></div></div>
    <p className="muted small">판매량으로 예상한 당첨자 수 대비. 낮을수록 한 사람의 몫이 커집니다.</p>
  </>;
}
