import { createContext, useContext, useEffect, useState } from 'react';
import type { Evidence } from '../lib/popularity';
import { mergeDraws, salesRound, type Draw, type Ticket } from '../lib/lotto';

/** 화면을 미리 만들 때 함께 담는 자료. 서버와 브라우저가 같은 값으로 시작합니다. */
export type PageData = { draws: Draw[]; popularity: number[]; evidence: Evidence | null; builtAt: string };
export const DataContext = createContext<PageData>(null as unknown as PageData);
export const useData = () => useContext(DataContext);

type DrawState = { draws: Draw[]; full: boolean; status: 'loading' | 'ready' | 'offline' };
let current: DrawState | undefined;
let started = false;
const watchers = new Set<(s: DrawState) => void>();
function publish(draws: Draw[], ok: boolean) {
  current = { draws, full: draws[draws.length - 1].round === 1, status: ok ? 'ready' : 'offline' };
  watchers.forEach(f => f(current!));
}

async function fetchNewer(after: number, cache: RequestCache = 'default') {
  const r = await fetch(`/api/draws?after=${after}`, { cache });
  if (!r.ok) throw new Error();
  return (await r.json() as { draws: Draw[] }).draws;
}
async function loadAll(initial: Draw[]) {
  let draws = initial, ok = true;
  try {
    const r = await fetch('/data/draws.json');
    if (!r.ok) throw new Error();
    draws = mergeDraws(draws, await r.json());
  } catch { ok = false; }
  try { draws = mergeDraws(draws, await fetchNewer(draws[0].round)); } catch { ok = false; }
  publish(draws, ok);
}
/** 새 회차가 있는지 다시 확인합니다. 새로 도착했으면 true. */
export async function refreshDraws() {
  if (!current) return false;
  const before = current.draws[0].round;
  try {
    const more = await fetchNewer(before, 'no-store');
    if (!more.length) return false;
    publish(mergeDraws(current.draws, more), true);
    return current!.draws[0].round > before;
  } catch { return false; }
}

/** 처음에는 최근 회차만, 이어서 전체 기록과 최신 결과를 불러옵니다. 이후 갱신은 모든 화면에 함께 반영됩니다. */
export function useDraws(): DrawState {
  const { draws: initial } = useData();
  const [state, setState] = useState<DrawState>({ draws: initial, full: false, status: 'loading' });
  useEffect(() => {
    watchers.add(setState);
    if (current) setState(current);
    if (!started) { started = true; loadAll(initial); }
    return () => { watchers.delete(setState); };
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
  sendPicks(round, fresh.map(t => t.numbers));
  return fresh.length;
}
/** 방문자가 익명 집계를 끈 경우에만 이 값이 'no' 입니다. */
export const SHARE_KEY = 'lotto-share-picks';
/** 판매 중인 회차에 저장한 번호만, 번호와 회차만 보냅니다. 실패해도 기기 저장에는 영향이 없습니다. */
function sendPicks(round: number, games: number[][]) {
  if (localStorage.getItem(SHARE_KEY) === 'no' || round !== salesRound()) return;
  for (let i = 0; i < games.length; i += 10) {
    fetch('/api/picks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ round, games: games.slice(i, i + 10) }), keepalive: true })
      .then(r => { if (r.ok) window.dispatchEvent(new Event('lotto-picks-sent')); }).catch(() => {});
  }
}
