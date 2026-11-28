import { useMemo, useState } from 'react';
import { RotateCcw, Search } from 'lucide-react';
import { distribution, metrics, oddTheoretical, TOTAL } from '../../lib/analysis';
import { ALL, odd, pairs, stats, sum, type Draw } from '../../lib/lotto';
import { useData, useDraws } from '../data';
import { AdSlot } from '../components/ads';
import { PageReading } from '../components/content';
import { EvidenceTable } from '../components/evidence';
import { Ball, Balls, Bars, NumberGrid, PageTitle, Segmented, toast } from '../components/ui';

export function History() {
  const { draws, status, full } = useDraws();
  const [query, setQuery] = useState('');
  const [numbers, setNumbers] = useState<number[]>([]);
  const [open, setOpen] = useState(false);
  const [limit, setLimit] = useState(20);
  const list = draws.filter(d => (!query || String(d.round) === query.trim()) && numbers.every(n => d.numbers.includes(n)));
  return <>
    <PageTitle title="역대 당첨번호">{full ? `1회부터 ${draws[0].round}회까지` : status === 'loading' ? '전체 기록을 불러오는 중입니다.' : `최근 ${draws.length}개 회차`}</PageTitle>
    <div className="narrow wider">
      <div className="card tools">
        <div className="row"><label className="search"><Search size={16} /><input type="number" inputMode="numeric" aria-label="회차 검색" placeholder="회차 검색" value={query} onChange={e => { setQuery(e.target.value); setLimit(20); }} /></label>
          <button type="button" className="btn" aria-expanded={open} onClick={() => setOpen(!open)}>번호로 찾기{numbers.length > 0 && <em>{numbers.length}</em>}</button>
          {(query || numbers.length > 0) && <button type="button" className="icon" aria-label="검색 초기화" onClick={() => { setQuery(''); setNumbers([]); }}><RotateCcw size={16} /></button>}</div>
        {open && <NumberGrid state={n => (numbers.includes(n) ? 'on' : '')} onPick={n => {
          if (numbers.includes(n)) setNumbers(numbers.filter(x => x !== n));
          else if (numbers.length < 6) setNumbers([...numbers, n]);
          else toast('6개까지 고를 수 있습니다.');
          setLimit(20);
        }} />}
        {(query || numbers.length > 0) && <p className="small muted">{list.length.toLocaleString()}개 회차를 찾았습니다.</p>}
      </div>
      <ol className="history">{list.slice(0, limit).map(d => <li className="card" key={d.round}>
        <div className="when"><b>{d.round}회</b><span>{d.date.replaceAll('-', '.')}</span></div>
        <Balls numbers={d.numbers} bonus={d.bonus} />
        <div className="meta"><b>{d.prize ? `${(d.prize / 1e8).toFixed(1)}억원` : d.winners === 0 ? '당첨자 없음' : '확인 중'}</b>
          <span>{d.winners ? `${d.winners}명 · ` : ''}홀짝 {odd(d.numbers)}:{6 - odd(d.numbers)} · 합 {sum(d.numbers)}</span></div>
      </li>)}</ol>
      {!list.length && <p className="card empty">해당하는 당첨 기록이 없습니다.</p>}
      {list.length > limit && <button type="button" className="btn wide" onClick={() => setLimit(limit + 30)}>더 보기 ({(list.length - limit).toLocaleString()}개 남음)</button>}
    </div>
    <AdSlot />
    <PageReading view="history" />
  </>;
}

function NumberDetail({ n, count, gap, sample }: { n: number; count: number; gap: number; sample: Draw[] }) {
  const recent = sample.slice(0, 50).reverse();
  const together = ALL.filter(x => x !== n).map(x => ({ x, c: sample.filter(d => d.numbers.includes(n) && d.numbers.includes(x)).length }))
    .sort((a, b) => b.c - a.c || a.x - b.x).slice(0, 5).filter(t => t.c);
  return <div className="number-detail">
    <div className="row between"><div className="row"><Ball n={n} /><p><b>{n}번</b><span>{sample.length}회 중 {count}회 출현 · {gap === 0 ? '최근 회차에 출현' : `${gap}회째 미출현`}</span></p></div>
      <a className="btn primary" href={`/?include=${n}`}>이 번호 넣고 뽑기</a></div>
    <div><small>최근 {recent.length}회 흐름 (오른쪽이 최신)</small>
      <div className="timeline" role="img" aria-label={`최근 ${recent.length}회 중 ${recent.filter(d => d.numbers.includes(n)).length}회 출현`}>
        {recent.map((d, i) => <i key={d.round} className={d.numbers.includes(n) ? 'hit' : ''} title={`${d.round}회`} style={{ animationDelay: `${i * 8}ms` }} />)}</div></div>
    {together.length > 0 && <div><small>같은 회차에 함께 나온 번호</small>
      <ul className="together">{together.map(t => <li key={t.x}><Ball n={t.x} size="sm" /><span>{t.c}회</span></li>)}</ul></div>}
  </div>;
}

export function Stats() {
  const { popularity } = useData();
  const { draws, full } = useDraws();
  const [period, setPeriod] = useState(30);
  const [picked, setPicked] = useState<number | null>(null);
  const n = period === 0 ? draws.length : Math.min(period, draws.length);
  const sample = draws.slice(0, n);
  const s = useMemo(() => stats(draws, n), [draws, n]);
  const max = Math.max(1, ...s.map(x => x.count)), min = Math.min(...s.map(x => x.count));
  const cold = [...s].sort((a, b) => b.gap - a.gap || a.n - b.n).slice(0, 10);
  const lo = Math.min(...popularity), hi = Math.max(...popularity);
  const dist = (key: Parameters<typeof distribution>[1], label: (v: number) => string) => distribution(sample, key).map(r => ({ label: label(r.value), count: r.count }));
  const repeat = [0, 1, 2, 3, 4, 5, 6].map(v => ({ label: `${v}개`, count: sample.filter((d, i) => draws[i + 1] && metrics(d.numbers, draws[i + 1].numbers).repeat === v).length })).filter(x => x.count);
  const detail = picked ? s[picked - 1] : null;
  const charts: [string, string, { label: string; count: number }[]][] = [
    ['홀짝 비율', '홀수 : 짝수', ALL.slice(0, 7).map((_, i) => ({ label: `${i}:${6 - i}`, count: sample.filter(d => odd(d.numbers) === i).length }))],
    ['번호 합계', '본번호 6개의 합', [[21, 80], [81, 110], [111, 140], [141, 170], [171, 200], [201, 255]].map(([a, b]) => ({ label: `${a}–${b}`, count: sample.filter(d => sum(d.numbers) >= a && sum(d.numbers) <= b).length }))],
    ['연속번호', '1·2·3은 2쌍', [0, 1, 2, 3].map(v => ({ label: v === 3 ? '3쌍+' : `${v}쌍`, count: sample.filter(d => (v === 3 ? pairs(d.numbers) >= 3 : pairs(d.numbers) === v)).length }))],
    ['AC 값', '숫자 간격의 다양성', dist('ac', v => `AC ${v}`)],
    ['저고 비율', '저수 1~22 : 고수 23~45', dist('low', v => `${v}:${6 - v}`)],
    ['직전 회차 중복', '직전 본번호와 겹친 개수', repeat],
    ['소수 개수', '1은 소수가 아닙니다', dist('prime', v => `${v}개`)],
    ['번호대 개수', '10개 단위 구간', dist('zones', v => `${v}구간`)],
    ['끝수 종류', '일의 자리 종류', dist('ends', v => `${v}종류`)],
  ];
  return <>
    <PageTitle title="번호 통계" aside={<Segmented label="통계 기간" value={period} onChange={setPeriod} options={[[10, '10회'], [30, '30회'], [50, '50회'], [100, '100회'], [0, '전체']]} />}>
      {sample[sample.length - 1].round}~{sample[0].round}회 · 본번호 기준, 보너스 제외{!full && (period === 0 || period > draws.length) ? ' · 전체 기록 불러오는 중' : ''}</PageTitle>
    <section className="card">
      <div className="card-head"><h2>번호별 출현 횟수</h2><span className="legend">적음<i />많음</span></div>
      <div className="heat">{s.map(x => <button type="button" key={x.n} aria-pressed={picked === x.n} onClick={() => setPicked(x.n)} style={{ '--v': max === min ? 0.5 : (x.count - min) / (max - min) } as React.CSSProperties} aria-label={`${x.n}번 ${x.count}회`}><b>{x.n}</b><small>{x.count}</small></button>)}</div>
      <div aria-live="polite">{detail ? <NumberDetail key={detail.n} n={detail.n} count={detail.count} gap={detail.gap} sample={sample} /> : <p className="detail">번호를 누르면 최근 흐름과 함께 나온 번호를 볼 수 있습니다.</p>}</div>
    </section>
    <div className="chart-grid">{charts.map(([title, desc, items]) => <section className="card" key={title}><div className="card-head"><h2>{title}</h2><span className="muted small">{desc}</span></div><Bars items={items} total={sample.length} /></section>)}</div>
    <AdSlot />
    <div className="two">
      <section className="card"><div className="card-head"><h2>오래 안 나온 번호</h2></div>
        <div className="table-wrap"><table><thead><tr><th>번호</th><th>미출현</th><th>마지막 출현</th></tr></thead>
          <tbody>{cold.map(x => <tr key={x.n}><td><Ball n={x.n} size="sm" /></td><td>{x.gap}회</td><td>{draws[x.gap] ? `${draws[x.gap].round}회` : '확인 중'}</td></tr>)}</tbody></table></div></section>
      <section className="card"><div className="card-head"><h2>홀짝: 실제와 이론</h2></div>
        <div className="table-wrap"><table><thead><tr><th>홀:짝</th><th>실제</th><th>이론</th></tr></thead>
          <tbody>{oddTheoretical.map(r => <tr key={r.value}><td>{r.value}:{6 - r.value}</td><td>{((sample.filter(d => odd(d.numbers) === r.value).length / sample.length) * 100).toFixed(1)}%</td><td>{((r.count / TOTAL) * 100).toFixed(1)}%</td></tr>)}</tbody></table></div></section>
    </div>
    <section className="card section" id="popularity">
      <div className="card-head"><h2>번호별 몰림 지수</h2><span className="legend">덜 고름<i />많이 고름</span></div>
      <p className="muted small">그 번호가 당첨번호였던 회차의 3등 당첨자가 예상보다 많았는지를 평균한 값입니다. 1.00이 평균입니다. 다음에 나올 확률과는 무관합니다.</p>
      <div className="heat">{popularity.map((v, i) => <div key={i} style={{ '--v': (v - lo) / (hi - lo || 1) } as React.CSSProperties}><b>{i + 1}</b><small>{v.toFixed(2)}</small></div>)}</div>
      <EvidenceTable />
    </section>
    <PageReading view="stats" />
  </>;
}
