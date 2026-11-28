import { useEffect, useState } from 'react';
import { ChevronRight, Trophy, X } from 'lucide-react';
import { rank, salesRound } from '../../lib/lotto';
import { SHARE_KEY, useBox, useDraws } from '../data';
import { Confetti, CountUp } from './motion';
import { Switch } from './ui';

const SEEN = 'lotto-seen-result';

/** 저장한 번호의 최근 추첨 결과를 첫 화면 맨 위에 알려줍니다. 비교는 이 기기에서 합니다. */
export function MyResultBanner() {
  const { draws } = useDraws();
  const { tickets } = useBox();
  const [seen, setSeen] = useState(0);
  useEffect(() => { setSeen(Number(localStorage.getItem(SEEN)) || 0); }, []);
  // 최근 두 회차 안에서, 내가 저장한 번호가 있는 가장 최근 발표 회차
  const draw = draws.slice(0, 2).find(d => tickets.some(t => t.round === d.round));
  if (!draw || draw.round <= seen) return null;
  const mine = tickets.filter(t => t.round === draw.round);
  const ranks = mine.map(t => rank(t.numbers, draw).rank).filter(Boolean);
  const summary = [1, 2, 3, 4, 5].map(r => ({ r, n: ranks.filter(x => x === r).length })).filter(x => x.n).map(x => `${x.r}등 ${x.n}게임`).join(', ');
  return <aside className={`my-result${ranks.length ? ' win' : ''}`} aria-label="내 번호 추첨 결과">
    {ranks.length > 0 && <Confetti />}
    <Trophy size={20} />
    <p><b>{draw.round}회 결과가 나왔어요</b><span>저장한 {mine.length}게임 중 {summary || '당첨 없음'}</span></p>
    <a className="btn" href="/saved">확인<ChevronRight size={15} /></a>
    <button type="button" className="icon" aria-label="알림 닫기" onClick={() => { localStorage.setItem(SEEN, String(draw.round)); setSeen(draw.round); }}><X size={17} /></button>
  </aside>;
}

type Results = {
  open: { round: number; count: number };
  waiting: { round: number; count: number }[];
  results: { round: number; total: number; ranks: number[] }[];
};

/** 이 사이트에 판매 마감 전에 저장된 번호가 추첨에서 몇 개 맞았는지 보여줍니다. */
export function SiteResults() {
  const [data, setData] = useState<Results | null>(null);
  useEffect(() => {
    const load = (cache: RequestCache) => fetch('/api/results', { cache }).then(r => (r.ok ? r.json() as Promise<Results> : null)).then(d => d && setData(d)).catch(() => {});
    // 방금 저장한 뒤에는 브라우저에 남은 이전 값을 쓰지 않고 새로 받습니다.
    const refresh = () => load('no-store');
    load('default');
    window.addEventListener('lotto-picks-sent', refresh);
    // 이 영역이 화면에 보이는 동안에만 2~3분마다 새로 받습니다.
    const timer = setInterval(() => {
      const box = document.getElementById('site-results')?.getBoundingClientRect();
      if (!document.hidden && box && box.top < innerHeight && box.bottom > 0) refresh();
    }, 120_000 + Math.random() * 30_000);
    return () => { window.removeEventListener('lotto-picks-sent', refresh); clearInterval(timer); };
  }, []);
  if (!data) return null;
  return <section className="card section site-results" id="site-results">
    <div className="card-head"><h2>로또노트 저장 번호 적중 현황</h2>
      <span className="tag live"><i />{data.open.round}회 저장 <CountUp value={data.open.count} />게임</span></div>
    {data.waiting.map(w => <p className="notice" key={w.round}>{w.round}회 · 저장 {w.count.toLocaleString()}게임 · 추첨 결과를 기다리고 있습니다.</p>)}
    {data.results.some(r => r.ranks[0] > 0) && data.results.filter(r => r.ranks[0] > 0).map(r => <p className="verdict win" key={r.round}><b>{r.round}회 저장 번호에서 1등 일치 {r.ranks[0]}게임</b></p>)}
    {data.results.length ? <div className="table-wrap"><table>
      <thead><tr><th>회차</th><th>저장</th><th>1등</th><th>2등</th><th>3등</th><th>4등</th><th>5등</th></tr></thead>
      <tbody>{data.results.map(r => <tr key={r.round}><td>{r.round}회</td><td>{r.total.toLocaleString()}</td>{r.ranks.map((n, i) => <td key={i}>{n ? <b>{n.toLocaleString()}</b> : 0}</td>)}</tr>)}</tbody>
    </table></div> : <p className="muted small">추첨이 끝나면 회차별 결과가 여기에 표시됩니다.</p>}
    <p className="muted small">토요일 20:00 판매 마감 전에 이 사이트에 저장된 번호만 집계합니다(같은 번호는 한 번). 저장은 복권 구매가 아니며, 실제 당첨자를 뜻하지 않습니다.</p>
  </section>;
}

export function ShareSwitch() {
  const [on, setOn] = useState(true);
  const [round, setRound] = useState<number | null>(null);
  useEffect(() => { setOn(localStorage.getItem(SHARE_KEY) !== 'no'); setRound(salesRound()); }, []);
  return <section className="card">
    <Switch checked={on} onChange={v => { if (v) localStorage.removeItem(SHARE_KEY); else localStorage.setItem(SHARE_KEY, 'no'); setOn(v); }}
      hint="저장할 때 번호와 회차만 이름 없이 보내 적중 현황에 포함합니다.">익명 적중 현황에 참여</Switch>
    <p className="muted small">{round ? `${round}회부터의 새 저장에 적용됩니다. ` : ''}이미 보낸 번호는 누구의 것인지 알 수 없어 따로 지울 수 없습니다. <a href="/#site-results">현황 보기</a></p>
  </section>;
}
