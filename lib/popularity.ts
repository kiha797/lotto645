import { TOTAL } from './analysis';
import type { Draw } from './lotto';

/** 1,000원 1게임으로 환산했을 때 3등(5개 일치, 보너스 제외) 경우의 수 */
const COMBOS = { rank1: 1, rank3: 228 };
const usable = (draws: Draw[]) => draws.filter(d => d.round >= 262 && d.sales && d.w3 !== undefined);
const expected = (d: Draw, combos: number) => (d.sales! / 1000) * combos / TOTAL;

/** 번호별 몰림 지수: 그 번호가 당첨번호였던 회차의 (실제 3등 당첨자 / 예상 당첨자) 평균 */
export function numberPopularity(draws: Draw[]) {
  const total = Array<number>(45).fill(0), count = Array<number>(45).fill(0);
  for (const d of usable(draws)) {
    const ratio = d.w3! / expected(d, COMBOS.rank3);
    for (const n of d.numbers) { total[n - 1] += ratio; count[n - 1]++; }
  }
  return total.map((v, i) => (count[i] ? Math.round((v / count[i]) * 10000) / 10000 : 1));
}

export type Evidence = { trainRounds: [number, number]; testRounds: [number, number]; groups: { label: string; first: number; third: number; draws: number }[] };

/**
 * 검증: 오래된 절반으로 지수를 만들고, 최근 절반에 적용해
 * 지수가 낮은 1/4 회차와 높은 1/4 회차의 당첨자 수(예상 대비)를 비교합니다.
 */
export function popularityEvidence(draws: Draw[]): Evidence | null {
  const rows = usable(draws).sort((a, b) => a.round - b.round);
  if (rows.length < 200) return null;
  const half = Math.floor(rows.length / 2);
  const train = rows.slice(0, half), test = rows.slice(half);
  const index = numberPopularity(train);
  const sorted = test.map(d => ({ d, s: d.numbers.reduce((a, n) => a + index[n - 1], 0) / 6 })).sort((a, b) => a.s - b.s);
  const q = Math.floor(sorted.length / 4);
  const group = (label: string, part: typeof sorted) => {
    const ratio = (pick: (d: Draw) => number, combos: number) =>
      part.reduce((a, { d }) => a + pick(d), 0) / part.reduce((a, { d }) => a + expected(d, combos), 0);
    return { label, draws: part.length, first: ratio(d => d.winners ?? 0, COMBOS.rank1), third: ratio(d => d.w3!, COMBOS.rank3) };
  };
  return {
    trainRounds: [train[0].round, train[train.length - 1].round],
    testRounds: [test[0].round, test[test.length - 1].round],
    groups: [group('몰림 지수가 낮은 번호', sorted.slice(0, q)), group('몰림 지수가 높은 번호', sorted.slice(-q))],
  };
}

export const comboIndex = (ns: number[], popularity: number[]) => ns.reduce((a, n) => a + (popularity[n - 1] ?? 1), 0) / ns.length;
export const crowdLabel = (index: number) => (index < 0.99 ? '적음' : index > 1.01 ? '많음' : '보통');
