import { allows, matchesRules, metrics, type Rules } from './analysis';
import { comboIndex } from './popularity';

export type Draw = {
  round: number; date: string; numbers: number[]; bonus: number;
  prize?: number; winners?: number;
  /** 총 판매금액(원)과 3등 당첨자 수. 번호 몰림 지수 계산에만 씁니다. */
  sales?: number; w3?: number;
};
export type Ticket = { id: string; numbers: number[]; round: number; created: string; method: string };

export const ALL = Array.from({ length: 45 }, (_, i) => i + 1);
export const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0);
export const odd = (ns: number[]) => ns.filter(n => n % 2).length;
export const pairs = (ns: number[]) => ns.filter((n, i) => i > 0 && n === ns[i - 1] + 1).length;

export function validNumbers(n: unknown): n is number[] {
  return Array.isArray(n) && n.length === 6 && new Set(n).size === 6 && n.every(x => Number.isInteger(x) && x >= 1 && x <= 45);
}
export function validDraw(d: Draw) {
  return !!d && Number.isInteger(d.round) && d.round > 0 && validNumbers(d.numbers) && Number.isInteger(d.bonus)
    && d.bonus >= 1 && d.bonus <= 45 && !d.numbers.includes(d.bonus) && /^\d{4}-\d{2}-\d{2}/.test(d.date);
}
export function stats(draws: Draw[], period: number) {
  const subset = draws.slice(0, period);
  return ALL.map(n => {
    const last = draws.findIndex(d => d.numbers.includes(n));
    return { n, count: subset.filter(d => d.numbers.includes(n)).length, gap: last < 0 ? draws.length : last };
  });
}
export function rank(ns: number[], d: Draw) {
  const hits = ns.filter(n => d.numbers.includes(n)).length;
  const bonus = ns.includes(d.bonus);
  return { hits, bonus, rank: hits === 6 ? 1 : hits === 5 && bonus ? 2 : hits === 5 ? 3 : hits === 4 ? 4 : hits === 3 ? 5 : 0 };
}
export function random() { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] / 4294967296; }

/**
 * 많은 사람이 고를 법한 모양인지 검사합니다. (당첨확률과는 무관, 당첨금을 나눌 사람 수에 관한 추정)
 * 용지 배열은 한 줄에 7칸 기준입니다.
 */
export function crowdedReasons(ns: number[], past?: Set<string>) {
  const s = [...ns].sort((a, b) => a - b);
  const reasons: string[] = [];
  if (s.filter(n => n >= 32).length < 2) reasons.push('생일 범위(31 이하)에 몰림');
  let run = 1, step = 1;
  for (let i = 1; i < s.length; i++) {
    run = s[i] === s[i - 1] + 1 ? run + 1 : 1;
    if (run >= 3) { reasons.push('3개 이상 연속'); break; }
  }
  for (let i = 2; i < s.length; i++) {
    step = s[i] - s[i - 1] === s[i - 1] - s[i - 2] ? step + 1 : 1;
    if (step >= 3) { reasons.push('같은 간격 반복'); break; }
  }
  const most = (key: (n: number) => number) => {
    const m = new Map<number, number>();
    for (const n of s) m.set(key(n), (m.get(key(n)) ?? 0) + 1);
    return Math.max(...m.values());
  };
  if (most(n => n % 10) >= 3) reasons.push('같은 끝수 3개 이상');
  if (most(n => Math.floor((n - 1) / 7)) >= 4 || most(n => (n - 1) % 7) >= 4) reasons.push('용지에서 한 줄 모양');
  if (past?.has(s.join(','))) reasons.push('과거 1등 번호와 동일');
  return reasons;
}

export type GenerateOptions = {
  method: string; count: number; include: number[]; exclude: number[];
  period: number; rules?: Rules;
  /** 게임끼리 겹쳐도 되는 번호 수(꼭 포함 번호 제외). undefined면 제한 없음. */
  overlap?: number;
  /** 번호별 몰림 지수(1이 평균, 작을수록 덜 고름) */
  popularity?: number[];
};

export function generate(draws: Draw[], opts: GenerateOptions) {
  const data = stats(draws, opts.period);
  const maxCount = Math.max(0, ...data.map(x => x.count));
  const past = opts.method === 'smart' ? new Set(draws.map(d => d.numbers.join(','))) : undefined;
  const weight = (n: number) => {
    if (opts.method === 'smart') return Math.exp((1 - (opts.popularity?.[n - 1] ?? 1)) * 15);
    if (opts.method === 'hot') return data[n - 1].count + 1;
    if (opts.method === 'cold') return data[n - 1].gap + 1;
    if (opts.method === 'rare') return maxCount + 1 - data[n - 1].count;
    return 1;
  };
  const fits = (ns: number[]) => {
    if (opts.method === 'smart') {
      // 직접 3개 이상 지정했으면 사용자의 선택을 우선합니다.
      if (opts.include.length < 3 && crowdedReasons(ns, past).length) return false;
      // 번호를 지정하지 않았다면 몰림 지수가 평균 이하인 조합만 씁니다.
      if (opts.popularity && !opts.include.length && !opts.exclude.length && comboIndex(ns, opts.popularity) > 1) return false;
    }
    return matchesRules(ns, draws[0]?.numbers ?? [], opts.rules ?? {});
  };
  const shared = (a: number[], b: number[]) => a.filter(n => b.includes(n) && !opts.include.includes(n)).length;
  const base = ALL.filter(n => !opts.include.includes(n) && !opts.exclude.includes(n));

  let best: number[][] = [];
  let improvedAt = 0;
  // 겹침 제한이 있으면 앞 게임이 번호를 소진할 수 있어, 묶음 전체를 다시 시도합니다.
  for (let restart = 0; restart < (opts.overlap === undefined ? 1 : 60) && restart - improvedAt <= 8 && best.length < opts.count; restart++) {
    const out: number[][] = [];
    const keys = new Set<string>();
    const limit = opts.overlap === undefined ? 20000 : 1500;
    for (let attempts = 0; attempts < limit && out.length < opts.count; attempts++) {
      const ns = [...opts.include];
      const pool = opts.overlap === 0 ? base.filter(n => !out.some(row => row.includes(n))) : [...base];
      while (ns.length < 6 && pool.length) {
        const weights = pool.map(weight);
        let r = random() * sum(weights);
        let i = 0;
        for (; i < pool.length - 1; i++) { r -= weights[i]; if (r < 0) break; }
        ns.push(pool.splice(i, 1)[0]);
      }
      if (ns.length < 6) break;
      ns.sort((a, b) => a - b);
      if (!fits(ns)) continue;
      if (opts.overlap !== undefined && out.some(row => shared(row, ns) > opts.overlap!)) continue;
      if (opts.rules?.sharedCounts?.length && out.some(row => !allows(opts.rules!.sharedCounts, row.filter(n => ns.includes(n)).length))) continue;
      const key = ns.join(',');
      if (!keys.has(key)) { keys.add(key); out.push(ns); }
    }
    if (out.length > best.length) { best = out; improvedAt = restart; }
  }
  return best;
}

/**
 * 한 게임만 다시 뽑습니다. pins 의 번호는 그대로 둡니다.
 * spread 이면 다른 게임의 번호를 되도록 피하고, 불가능하면 겹침을 허용합니다.
 */
export function reroll(draws: Draw[], opts: GenerateOptions, rows: number[][], index: number, pins: number[], spread: boolean) {
  const include = [...new Set([...pins, ...opts.include])].sort((a, b) => a - b);
  if (include.length >= 6) return null;
  const others = rows.filter((_, i) => i !== index);
  const used = others.flat().filter(n => !include.includes(n));
  const taken = new Set(rows.map(r => r.join(',')));
  const pools = spread ? [[...new Set([...opts.exclude, ...used])], opts.exclude] : [opts.exclude];
  for (const exclude of pools) {
    if (45 - exclude.filter(n => !include.includes(n)).length < 6) continue;
    for (let attempt = 0; attempt < 6; attempt++) {
      const [next] = generate(draws, { ...opts, include, exclude: exclude.filter(n => !include.includes(n)), count: 1, overlap: undefined });
      if (!next) break;
      if (!taken.has(next.join(','))) return next;
    }
  }
  return null;
}

export function expectedRound(now = new Date()) {
  return Math.max(1, Math.floor((now.getTime() - Date.parse('2002-12-07T20:45:00+09:00')) / 604800000) + 2);
}
export function drawDate(round: number) { return new Date(Date.parse('2002-12-07T20:45:00+09:00') + (round - 1) * 604800000); }

/** 판매 마감: 추첨일(토) 20:00. 추첨 방송 45분 전입니다. */
export function salesClose(round: number) { return new Date(drawDate(round).getTime() - 45 * 60_000); }
/** 지금 사는(저장하는) 번호가 해당하는 회차 */
export function salesRound(now = new Date()) {
  const round = expectedRound(now);
  return now.getTime() >= salesClose(round).getTime() ? round + 1 : round;
}

export function mergeDraws(base: Draw[], more: Draw[]) {
  const map = new Map(base.map(d => [d.round, d]));
  for (const d of more) if (validDraw(d)) map.set(d.round, { ...map.get(d.round), ...d });
  return [...map.values()].sort((a, b) => b.round - a.round);
}
