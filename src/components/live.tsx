// 첫 화면 위쪽: 판매 → 마감 → 추첨 → 결과 도착을 실시간으로 보여줍니다.
import { useEffect, useRef, useState } from 'react';
import { ChevronRight, RefreshCw } from 'lucide-react';
import { drawDate, expectedRound, salesClose, salesRound, type Draw } from '../../lib/lotto';
import { refreshDraws, useDraws, useNow } from '../data';
import { Confetti, useRoll } from './motion';
import { Ball, toast } from './ui';

/** 추첨 뒤 이 시간 동안만 자동으로 새 결과를 확인합니다. */
const AUTO_CHECK_MS = 3 * 60 * 60_000;
const POLL_MS = 120_000;
/** 토요일 추첨(20:45) 뒤 일요일 06:00 판매 재개까지 */
const RESUME_AFTER_DRAW_MS = (9 * 60 + 15) * 60_000;

function LatestCard({ draw }: { draw: Draw }) {
  // 화면을 보는 동안 새 회차가 도착하면 추첨하듯 다시 보여줍니다.
  const first = useRef(draw.round);
  const arrived = draw.round !== first.current;
  const all = [...draw.numbers, draw.bonus];
  const { values, spinning } = useRoll(all, arrived ? `draw-${draw.round}` : null, 400);
  useEffect(() => { if (arrived) toast(`${draw.round}회 당첨번호가 도착했어요.`); }, [arrived, draw.round]);
  return <section className="card latest">
    {arrived && <Confetti key={draw.round} />}
    <div className="card-head"><h2><em>{draw.round.toLocaleString()}회</em> 당첨번호</h2><span className="muted">{draw.date.replaceAll('-', '.')}</span></div>
    <span className="balls" role="img" aria-label={`번호 ${draw.numbers.join(', ')}, 보너스 ${draw.bonus}`}>
      {values.slice(0, 6).map((n, i) => <Ball key={i} n={n} size="lg" rolling={spinning[i]} />)}
      <i className="plus">+</i><Ball n={values[6]} size="lg" rolling={spinning[6]} />
    </span>
    <dl>
      <div><dt>1등 1인당</dt><dd>{draw.prize ? `${(draw.prize / 1e8).toFixed(1)}억원` : '확인 중'}</dd></div>
      <div><dt>1등 당첨</dt><dd>{draw.winners ?? '—'}명</dd></div>
      <a href="/history">전체 기록<ChevronRight size={15} /></a>
    </dl>
  </section>;
}

function NextCard({ latest, ready }: { latest: number; ready: boolean }) {
  const now = useNow();
  const [checking, setChecking] = useState(false);
  const upcoming = now ? expectedRound(now) : null;
  const completed = upcoming ? upcoming - 1 : null;
  const phase = !now || !upcoming ? 'idle'
    : ready && latest < completed! ? 'result'
      : salesRound(now) > upcoming ? 'closed'
        : now.getTime() - drawDate(upcoming - 1).getTime() < RESUME_AFTER_DRAW_MS ? 'break' : 'open';
  const round = phase === 'result' ? completed! : upcoming;
  const target = now && upcoming ? (phase === 'open' ? salesClose(upcoming) : phase === 'break' ? new Date(drawDate(upcoming - 1).getTime() + RESUME_AFTER_DRAW_MS) : drawDate(upcoming)) : null;
  const left = now && target ? Math.max(0, Math.floor((target.getTime() - now.getTime()) / 1000)) : null;
  const week = now && upcoming ? Math.min(1, Math.max(0, (now.getTime() - drawDate(upcoming - 1).getTime()) / 604_800_000)) : 0;
  const parts: [string, number | null][] = left === null ? [['일', null], ['시간', null], ['분', null], ['초', null]]
    : [['일', Math.floor(left / 86400)], ['시간', Math.floor(left / 3600) % 24], ['분', Math.floor(left / 60) % 60], ['초', left % 60]];

  const autoCheck = phase === 'result' && !!now && now.getTime() - drawDate(completed!).getTime() < AUTO_CHECK_MS;
  useEffect(() => {
    if (!autoCheck) return;
    // 접속자가 한꺼번에 몰리지 않도록 간격을 조금씩 다르게 합니다.
    const timer = setInterval(() => { if (!document.hidden) refreshDraws(); }, POLL_MS + Math.random() * 30_000);
    const back = () => { if (!document.hidden) refreshDraws(); };
    document.addEventListener('visibilitychange', back);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', back); };
  }, [autoCheck]);

  const check = async () => {
    setChecking(true);
    const found = await refreshDraws();
    if (!found) toast('아직 당첨번호가 올라오지 않았습니다.');
    setTimeout(() => setChecking(false), 15_000);
  };
  const status = { idle: '불러오는 중', open: '판매 중', closed: '판매 마감 · 추첨 대기', result: '결과 확인 중', break: '추첨 완료 · 판매 준비' }[phase];

  return <section className={`card next phase-${phase}`}>
    <div className="card-head"><span className="live"><i />{status}</span>
      <span>{now && round ? `${drawDate(round).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric' })} 토 20:45 추첨` : ''}</span></div>
    {phase === 'result' ? <>
      <h2>{round?.toLocaleString()}회 당첨번호를 기다리고 있어요</h2>
      <p>{autoCheck ? '이 화면을 열어두면 자동으로 확인해 알려드립니다.' : '아직 반영되지 않았습니다. 잠시 후 다시 확인해주세요.'}</p>
      <div className="scanline" aria-hidden="true"><i /></div>
      <button type="button" className="btn" onClick={check} disabled={checking}><RefreshCw size={15} className={checking ? 'spin' : ''} />지금 확인</button>
    </> : <>
      <h2>{round ? `${round.toLocaleString()}회 ` : ''}{phase === 'closed' ? '추첨까지' : phase === 'open' ? '판매 마감까지' : phase === 'break' ? '판매 시작까지' : '다음 추첨'}</h2>
      <div className="countdown" role="timer">{parts.map(([unit, v]) => <div key={unit}><b key={v ?? '-'}>{v === null ? '–' : String(v).padStart(2, '0')}</b><span>{unit}</span></div>)}</div>
      <div className="week" aria-hidden="true"><i style={{ width: `${week * 100}%` }} /></div>
      <a className="btn" href="/check">지난 회차 당첨 확인</a>
    </>}
  </section>;
}

export function LiveHero() {
  const { draws, status } = useDraws();
  return <div className="hero"><LatestCard draw={draws[0]} /><NextCard latest={draws[0].round} ready={status !== 'loading'} /></div>;
}
