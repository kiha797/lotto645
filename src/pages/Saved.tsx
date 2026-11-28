import { useEffect, useState } from 'react';
import { Bookmark, CloudDownload, CloudUpload, Copy, Download, Trash2 } from 'lucide-react';
import { rank, type Ticket } from '../../lib/lotto';
import { MAX_TICKETS, readBox, useBox, useDraws, writeBox } from '../data';
import { ShareSwitch } from '../components/results';
import { Balls, copyText, PageTitle, Segmented, toast } from '../components/ui';
import { prizeText } from './Check';

const CODE_KEY = 'lotto-box-code';
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => ALPHABET[b % 32]).join('');
const pretty = (c: string) => c.replace(/(.{4})(?=.)/g, '$1-');
const clean = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, '');

function Backup() {
  const { tickets } = useBox();
  const [code, setCode] = useState('');
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  useEffect(() => { setCode(localStorage.getItem(CODE_KEY) ?? ''); }, []);

  async function call(method: string, useCode: string, body?: unknown) {
    const r = await fetch('/api/box', { method, headers: { 'X-Box-Code': useCode, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const data = await r.json().catch(() => ({})) as { error?: string; tickets?: Ticket[] };
    if (!r.ok) throw new Error(data.error ?? '서버에 연결하지 못했습니다.');
    return data;
  }
  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    try { await task(); } catch (e) { toast((e as Error).message === 'Failed to fetch' ? '인터넷 연결을 확인해주세요.' : (e as Error).message); } finally { setBusy(false); }
  };
  const backup = () => run(async () => {
    const c = code || newCode();
    await call('PUT', c, { tickets: readBox() });
    localStorage.setItem(CODE_KEY, c); setCode(c);
    toast(`${readBox().length}게임을 백업했습니다.`);
  });
  const restore = () => run(async () => {
    const c = clean(input || code);
    if (c.length !== 16) throw new Error('보관 코드 16자리를 입력해주세요.');
    const data = await call('GET', c);
    const mine = readBox();
    const added = (data.tickets ?? []).filter(t => !mine.some(m => m.round === t.round && m.numbers.join() === t.numbers.join()));
    writeBox([...mine, ...added].sort((a, b) => b.created.localeCompare(a.created)));
    localStorage.setItem(CODE_KEY, c); setCode(c); setInput('');
    toast(added.length ? `${added.length}게임을 불러왔습니다.` : '새로 불러올 번호가 없습니다.');
  });
  const erase = () => run(async () => {
    await call('DELETE', code);
    localStorage.removeItem(CODE_KEY); setCode(''); setConfirming(false);
    toast('서버의 백업을 삭제했습니다. 이 기기의 번호는 그대로입니다.');
  });

  return <section className="card backup">
    <h2>기기 바꿔도 이어보기</h2>
    <p className="muted small">번호는 기본으로 이 기기에만 저장됩니다. 백업하면 보관 코드가 만들어지고, 다른 기기에서 그 코드로 불러올 수 있습니다. 코드를 아는 사람은 누구나 볼 수 있으니 공유에 주의하세요.</p>
    {code && <div className="code"><span><small>내 보관 코드</small><b>{pretty(code)}</b></span>
      <button type="button" className="icon" onClick={() => copyText(pretty(code), '보관 코드를 복사했습니다.')} aria-label="보관 코드 복사"><Copy size={17} /></button></div>}
    <button type="button" className="btn primary wide" onClick={backup} disabled={busy || (!tickets.length && !code)}><CloudUpload size={16} />{code ? '지금 상태로 백업 갱신' : '백업하고 코드 만들기'}</button>
    <form className="row paste" onSubmit={e => { e.preventDefault(); restore(); }}>
      <input aria-label="보관 코드" placeholder={code ? '다른 코드 입력 (비우면 내 코드)' : '보관 코드 입력'} value={input} onChange={e => setInput(e.target.value)} autoCapitalize="characters" />
      <button type="submit" className="btn" disabled={busy || (!input && !code)}><CloudDownload size={16} />불러오기</button>
    </form>
    {code && (confirming
      ? <div className="row"><span className="small">서버 백업을 삭제할까요?</span><button type="button" className="btn danger" onClick={erase} disabled={busy}>삭제</button><button type="button" className="btn" onClick={() => setConfirming(false)}>취소</button></div>
      : <button type="button" className="link" onClick={() => setConfirming(true)}>서버 백업 삭제</button>)}
  </section>;
}

export function Saved() {
  const { draws } = useDraws();
  const { tickets, loaded } = useBox();
  const [filter, setFilter] = useState<'all' | 'wait' | 'done'>('all');
  const drawOf = (r: number) => draws.find(d => d.round === r);
  const shown = tickets.filter(t => filter === 'all' || (filter === 'done') === !!drawOf(t.round));
  const rounds = [...new Set(shown.map(t => t.round))].sort((a, b) => b - a);
  const remove = (t: Ticket) => {
    writeBox(readBox().filter(x => x.id !== t.id));
    toast('삭제했습니다.', { label: '되돌리기', run: () => writeBox([t, ...readBox().filter(x => x.id !== t.id)].sort((a, b) => b.created.localeCompare(a.created))) });
  };
  const download = () => {
    const quote = (s: string) => `"${s.replace(/"/g, '""').replace(/^([=+\-@])/, "'$1")}"`;
    const csv = '﻿회차,번호1,번호2,번호3,번호4,번호5,번호6,생성방식,저장일\n' + tickets.map(t => [t.round, ...t.numbers, quote(t.method), t.created.slice(0, 10)].join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const a = document.createElement('a'); a.href = url; a.download = '로또노트_내번호.csv'; a.click(); URL.revokeObjectURL(url);
  };
  return <>
    <PageTitle title="보관함" aside={<button type="button" className="btn" onClick={download} disabled={!tickets.length}><Download size={15} />엑셀(CSV) 저장</button>}>
      저장한 번호는 추첨 결과가 나오면 자동으로 비교합니다. ({tickets.length}/{MAX_TICKETS})</PageTitle>
    <div className="main-grid">
      <div>
        <Segmented label="보관함 필터" value={filter} onChange={setFilter} options={[['all', '전체'], ['wait', '추첨 대기'], ['done', '결과 발표']]} />
        {loaded && !shown.length && <div className="card empty"><Bookmark size={30} /><h2>{tickets.length ? '해당하는 번호가 없습니다' : '아직 저장한 번호가 없습니다'}</h2><a className="btn primary" href="/">번호 뽑으러 가기</a></div>}
        {rounds.map(r => { const d = drawOf(r); const list = shown.filter(t => t.round === r); const wins = d ? list.filter(t => rank(t.numbers, d).rank).length : 0;
          return <section className="card round-group" key={r}>
            <div className="card-head"><h2>{r}회</h2><span className={`tag${wins ? ' win' : ''}`}>{d ? (wins ? `${wins}게임 당첨` : '미당첨') : '추첨 대기'}</span></div>
            {d && <div className="winning"><span>당첨번호</span><Balls numbers={d.numbers} bonus={d.bonus} size="sm" /></div>}
            <ol className="results">{list.map((t, i) => { const res = d ? rank(t.numbers, d) : null; return <li key={t.id}>
              <i>{String.fromCharCode(65 + (i % 26))}</i>
              <div><Balls numbers={t.numbers} match={d && (res!.rank === 2 ? [...d.numbers, d.bonus] : d.numbers)} />
                <p>{res?.rank ? <><span className="crowd c-적음">{res.rank}등</span><span>{prizeText(res.rank, d!)}</span></> : res ? <span>{res.hits}개 일치</span> : null}<span>{t.method}</span></p></div>
              <button type="button" className="icon" aria-label="번호 복사" onClick={() => copyText(t.numbers.join(', '))}><Copy size={16} /></button>
              <button type="button" className="icon" aria-label="삭제" onClick={() => remove(t)}><Trash2 size={16} /></button>
            </li>; })}</ol>
          </section>; })}
      </div>
      <aside className="side"><Backup /><ShareSwitch /></aside>
    </div>
  </>;
}
