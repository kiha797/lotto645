import { useEffect, useRef, useState } from 'react';
import { Camera, ChevronLeft, ChevronRight, ClipboardPaste, X } from 'lucide-react';
import { rank, salesRound, type Draw } from '../../lib/lotto';
import { parseTicketQr } from '../../lib/qr';
import { saveTickets, useBox, useDraws } from '../data';
import { AdSlot } from '../components/ads';
import { Confetti } from '../components/motion';
import { PageReading } from '../components/content';
import { Balls, NumberGrid, PageTitle, Segmented, toast } from '../components/ui';

const FIXED: Record<number, string> = { 4: '50,000원', 5: '5,000원' };
export function prizeText(r: number, d: Draw) {
  if (r === 1) return d.prize ? `${d.prize.toLocaleString()}원` : '당첨금 확인 필요';
  return FIXED[r] ?? '당첨금은 동행복권에서 확인';
}

function ResultList({ games, draw }: { games: number[][]; draw: Draw }) {
  const results = games.map(g => rank(g, draw));
  const wins = results.filter(r => r.rank).length;
  return <div className="check-result" aria-live="polite">
    <div className={`verdict${wins ? ' win' : ''}`}>
      {wins > 0 && <Confetti key={`${draw.round}-${games.join()}`} />}
      <b>{wins ? `${wins}게임 당첨` : '아쉽게도 미당첨'}</b>
      <span>{draw.round}회 · {draw.date.replaceAll('-', '.')}</span>
      <Balls numbers={draw.numbers} bonus={draw.bonus} size="sm" />
    </div>
    <ol className="results">{games.map((g, i) => { const r = results[i]; return <li key={i}>
      <i>{String.fromCharCode(65 + i)}</i>
      <div><Balls numbers={g} match={r.rank === 2 ? [...draw.numbers, draw.bonus] : draw.numbers} />
        <p>{r.rank ? <><span className="crowd c-적음">{r.rank}등</span><span>{prizeText(r.rank, draw)}</span></> : <span>{r.hits}개 일치</span>}</p></div>
    </li>; })}</ol>
    <p className="muted small">참고용 비교입니다. 실제 당첨 여부와 금액은 <a href="https://www.dhlottery.co.kr/lt645/result" target="_blank" rel="noreferrer">동행복권</a>에서 확인하세요.</p>
  </div>;
}

function Scanner({ onText, onClose }: { onText: (t: string) => boolean; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [message, setMessage] = useState('용지의 QR 코드를 화면 가운데에 맞춰주세요.');
  useEffect(() => {
    let stream: MediaStream | undefined, timer = 0, alive = true;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (!alive) return stream.getTracks().forEach(t => t.stop());
        video.current!.srcObject = stream; await video.current!.play();
        const detector = new (window as any).BarcodeDetector({ formats: ['qr_code'] });
        const tick = async () => {
          if (!alive) return;
          try {
            const [code] = await detector.detect(video.current);
            if (code) { if (onText(code.rawValue)) return; setMessage('로또 6/45 용지의 QR이 아닙니다.'); }
          } catch { /* 프레임이 준비되지 않은 경우 다시 시도 */ }
          timer = window.setTimeout(tick, 250);
        };
        tick();
      } catch { setMessage('카메라를 열 수 없습니다. 브라우저의 카메라 권한을 확인하거나 QR 주소를 붙여넣어 주세요.'); }
    })();
    return () => { alive = false; clearTimeout(timer); stream?.getTracks().forEach(t => t.stop()); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="scanner">
    <video ref={video} playsInline muted />
    <p>{message}</p>
    <button type="button" className="btn" onClick={onClose}><X size={15} />닫기</button>
  </div>;
}

export function Check() {
  const { draws, full, status } = useDraws();
  const { tickets } = useBox();
  const [tab, setTab] = useState<'qr' | 'manual' | 'box'>('qr');
  const [round, setRound] = useState<number | null>(null);
  const [picked, setPicked] = useState<number[]>([]);
  const [ticket, setTicket] = useState<{ round: number; games: number[][] } | null>(null);
  const [text, setText] = useState('');
  const [scanning, setScanning] = useState(false);
  const [canScan, setCanScan] = useState(false);
  const latest = draws[0].round;
  const current = round ?? latest;
  const draw = draws.find(d => d.round === current);

  const readQr = (value: string) => {
    const parsed = parseTicketQr(value);
    if (!parsed) return false;
    setTicket(parsed); setScanning(false); setTab('qr');
    return true;
  };
  useEffect(() => {
    setCanScan('BarcodeDetector' in window && !!navigator.mediaDevices?.getUserMedia);
    const q = new URLSearchParams(location.search);
    const ns = (q.get('numbers') ?? '').split(',').filter(Boolean).map(Number);
    if (ns.length === 6 && new Set(ns).size === 6 && ns.every(n => Number.isInteger(n) && n >= 1 && n <= 45)) {
      setPicked(ns.sort((a, b) => a - b)); setTab('manual');
      const r = Number(q.get('round')); if (Number.isInteger(r) && r > 0) setRound(r);
    }
    if (q.get('v')) readQr(location.href);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const ticketDraw = ticket && draws.find(d => d.round === ticket.round);
  const checked = tickets.map(t => ({ t, d: draws.find(d => d.round === t.round) })).filter(x => x.d);
  const move = (n: number) => setRound(Math.min(latest, Math.max(1, current + n)));

  return <>
    <PageTitle title="당첨 확인">QR을 읽거나 번호를 누르면 바로 알려드립니다.</PageTitle>
    <div className="narrow">
      <Segmented label="확인 방법" value={tab} onChange={setTab} options={[['qr', 'QR 확인'], ['manual', '번호 입력'], ['box', '보관함 번호']]} />
      {tab === 'qr' && <section className="card">
        {scanning ? <Scanner onText={readQr} onClose={() => setScanning(false)} />
          : canScan ? <button type="button" className="btn primary big" onClick={() => { setTicket(null); setScanning(true); }}><Camera size={19} />카메라로 QR 스캔</button>
            : <p className="notice">이 브라우저는 사이트 안 QR 스캔을 지원하지 않습니다. 휴대폰 기본 카메라로 용지의 QR을 읽은 뒤, 열린 주소를 복사해 아래에 붙여넣어 주세요.</p>}
        <form className="row paste" onSubmit={e => { e.preventDefault(); if (!readQr(text)) toast('로또 QR 주소를 읽지 못했습니다. 주소 전체를 붙여넣어 주세요.'); }}>
          <input aria-label="QR 주소" placeholder="QR 주소 붙여넣기" value={text} onChange={e => setText(e.target.value)} />
          <button type="submit" className="btn"><ClipboardPaste size={15} />확인</button>
        </form>
        {ticket && (ticketDraw ? <ResultList games={ticket.games} draw={ticketDraw} />
          : <div className="check-result"><p className="notice">{ticket.round > latest ? `${ticket.round}회는 아직 당첨번호가 반영되지 않았습니다.` : status === 'loading' ? '당첨 기록을 불러오는 중입니다.' : `${ticket.round}회 기록을 불러오지 못했습니다.`}</p>
            <button type="button" className="btn primary" onClick={() => { const n = saveTickets(ticket.games, ticket.round, 'QR'); toast(n > 0 ? `${n}게임을 저장했습니다.` : n === 0 ? '이미 저장한 번호입니다.' : '보관함이 가득 찼습니다.'); }}>보관함에 저장해 두기</button></div>)}
      </section>}
      {tab === 'manual' && <section className="card">
        <div className="round-pick">
          <button type="button" className="icon" onClick={() => move(-1)} disabled={current <= 1} aria-label="이전 회차"><ChevronLeft size={18} /></button>
          <label><input type="number" inputMode="numeric" aria-label="확인할 회차" min={1} max={latest} value={current} onChange={e => setRound(Number(e.target.value) || null)} />회</label>
          <button type="button" className="icon" onClick={() => move(1)} disabled={current >= latest} aria-label="다음 회차"><ChevronRight size={18} /></button>
        </div>
        <div className="picked"><span>{picked.length ? <Balls numbers={picked} /> : <span className="muted">번호 6개를 눌러주세요.</span>}</span>
          <button type="button" className="btn ghost" onClick={() => setPicked([])} disabled={!picked.length}>지우기</button></div>
        <NumberGrid state={n => (picked.includes(n) ? 'on' : '')} onPick={n => {
          if (picked.includes(n)) setPicked(picked.filter(x => x !== n));
          else if (picked.length < 6) setPicked([...picked, n].sort((a, b) => a - b));
          else toast('6개를 모두 골랐습니다. 다른 번호를 먼저 해제해주세요.');
        }} />
        {picked.length === 6 && (draw ? <ResultList games={[picked]} draw={draw} />
          : <p className="notice">{!full && status === 'loading' ? '당첨 기록을 불러오는 중입니다.' : current > latest ? '아직 반영되지 않은 회차입니다.' : `${current}회 기록을 확인할 수 없습니다.`}</p>)}
        <button type="button" className="btn wide" disabled={picked.length !== 6} onClick={() => { const n = saveTickets([picked], salesRound(), '직접 입력'); toast(n > 0 ? `${salesRound()}회용으로 저장했습니다.` : n === 0 ? '이미 저장한 번호입니다.' : '보관함이 가득 찼습니다.'); }}>이 번호를 {salesRound()}회용으로 저장</button>
      </section>}
      {tab === 'box' && <section className="card">
        {!checked.length ? <p className="empty">결과가 발표된 저장 번호가 없습니다. <a href="/saved">보관함 보기</a></p>
          : <ol className="results">{checked.map(({ t, d }) => { const r = rank(t.numbers, d!); return <li key={t.id}>
            <i>{t.round}</i><div><Balls numbers={t.numbers} match={r.rank === 2 ? [...d!.numbers, d!.bonus] : d!.numbers} />
              <p>{r.rank ? <><span className="crowd c-적음">{r.rank}등</span><span>{prizeText(r.rank, d!)}</span></> : <span>{r.hits}개 일치</span>}</p></div></li>; })}</ol>}
      </section>}
    </div>
    <AdSlot />
    <PageReading view="check" />
  </>;
}
