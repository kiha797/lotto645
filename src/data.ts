import { createContext, useContext, useEffect, useState } from 'react';
import type { Evidence } from '../lib/popularity';
import { expectedRound, mergeDraws, type Draw, type Ticket } from '../lib/lotto';

/** 화면을 미리 만들 때 함께 담는 자료. 서버와 브라우저가 같은 값으로 시작합니다. */
export type PageData = { draws: Draw[]; popularity: number[]; evidence: Evidence | null; builtAt: string };
export const DataContext = createContext<PageData>(null as unknown as PageData);
export const useData = () => useContext(DataContext);

type DrawState = { draws: Draw[]; full: boolean; status: 'loading' | 'ready' | 'offline' };
let shared: Promise<{ draws: Draw[]; ok: boolean }> | undefined;

async function loadAll(initial: Draw[]) {
  let draws = initial, ok = true;
  try {
    const r = await fetch('/data/draws.json');
    if (!r.ok) throw new Error();
    draws = mergeDraws(draws, await r.json());
  } catch { ok = false; }
  try {
    const r = await fetch(`/api/draws?after=${draws[0].round}`);
    if (!r.ok) throw new Error();
    draws = mergeDraws(draws, (await r.json() as { draws: Draw[] }).draws);
  } catch { ok = false; }
  return { draws, ok };
}

/** 처음에는 최근 회차만, 이어서 전체 기록과 최신 결과를 불러옵니다. */
export function useDraws(): DrawState {
  const { draws: initial } = useData();
  const [state, setState] = useState<DrawState>({ draws: initial, full: false, status: 'loading' });
  useEffect(() => {
    let alive = true;
    shared ??= loadAll(initial);
    shared.then(({ draws, ok }) => {
      if (alive) setState({ draws, full: draws[draws.length - 1].round === 1, status: ok ? 'ready' : 'offline' });
    });
    return () => { alive = false; };
  }, [initial]);
  return state;
}

/** 브라우저에서만 아는 현재 시각. 서버에서 만든 화면과 어긋나지 않도록 처음에는 null 입니다. */
export function useNow(interval = 1000) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), interval);
    return () => clearInterval(t);
  }, [interval]);
  return now;
}

/* ---------- 내 번호 보관함 (이 기기에 저장) ---------- */
const BOX = 'lotto-box-v1';
export const MAX_TICKETS = 300;
const listeners = new Set<() => void>();
export function readBox(): Ticket[] {
  try {
    const v = JSON.parse(localStorage.getItem(BOX) ?? '[]');
    return Array.isArray(v) ? v : [];
  } catch { return []; }
}
export function writeBox(tickets: Ticket[]) {
  localStorage.setItem(BOX, JSON.stringify(tickets.slice(0, MAX_TICKETS)));
  listeners.forEach(f => f());
}
export function useBox() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const sync = () => setTickets(readBox());
    sync(); setLoaded(true);
    listeners.add(sync);
    window.addEventListener('storage', sync);
    return () => { listeners.delete(sync); window.removeEventListener('storage', sync); };
  }, []);
  return { tickets, loaded };
}
export const sameTicket = (t: Ticket, numbers: number[], round: number) => t.round === round && t.numbers.join(',') === numbers.join(',');
/** 새로 저장한 개수를 돌려줍니다. 저장 공간이 없으면 -1. */
export function saveTickets(rows: number[][], round: number, method: string) {
  const current = readBox();
  const created = new Date().toISOString();
  const fresh = rows.filter(ns => !current.some(t => sameTicket(t, ns, round)))
    .map(numbers => ({ id: crypto.randomUUID(), numbers, round, created, method }));
  if (current.length + fresh.length > MAX_TICKETS) return -1;
  try { writeBox([...fresh, ...current]); } catch { return -1; }
  return fresh.length;
}
export const nextRound = () => expectedRound();
