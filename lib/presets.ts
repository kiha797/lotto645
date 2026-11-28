import type { Rules } from './analysis';

/** 상세 조건. include/exclude 는 사용자가 직접 누른 번호이고, 나머지는 패턴 조건입니다. */
export type Conditions = {
  sumMin: string; sumMax: string;
  oddCounts: number[]; pairCounts: number[]; lowCounts: number[]; repeatCounts: number[]; zoneCounts: number[];
  endCounts: number[]; primeCounts: number[]; acValues: number[]; sharedCounts: number[];
};
export type Filters = Conditions & { include: number[]; exclude: number[] };

export const NO_CONDITIONS: Conditions = {
  sumMin: '', sumMax: '', oddCounts: [], pairCounts: [], lowCounts: [], repeatCounts: [], zoneCounts: [],
  endCounts: [], primeCounts: [], acValues: [], sharedCounts: [],
};

/** 추천 방식을 누르면 선택되는 기본 조건. 방문자는 바꾼 뒤 "내 기준"으로 저장할 수 있습니다. */
export const PRESETS: Record<string, Partial<Conditions>> = {
  // 2026-11-28 운영자가 정한 기준(최근 30회에서 자주 보인 구간)
  golden: {
    oddCounts: [2, 3, 4], sumMin: '111', sumMax: '170', pairCounts: [0, 1], lowCounts: [2, 3, 4], repeatCounts: [0, 1],
    zoneCounts: [3, 4], endCounts: [4, 5, 6], primeCounts: [0, 1, 2, 3],
  },
  smart: {},
  random: {},
  balanced: { oddCounts: [2, 3, 4], sumMin: '100', sumMax: '180' },
  hot: {},
  cold: {},
  rare: {},
  spread: { zoneCounts: [4, 5] },
  repeat: { repeatCounts: [1] },
  pattern: { oddCounts: [2, 3, 4], sumMin: '100', sumMax: '180', acValues: [7, 8, 9, 10], endCounts: [5, 6], zoneCounts: [3, 4, 5] },
};

export const presetFor = (method: string): Conditions => ({ ...NO_CONDITIONS, ...PRESETS[method] });

/** 저장값이 깨졌거나 예전 형식이어도 안전하게 읽습니다. */
export function readConditions(value: unknown): Conditions | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Record<string, unknown>;
  const out = { ...NO_CONDITIONS };
  for (const key of Object.keys(NO_CONDITIONS) as (keyof Conditions)[]) {
    if (key === 'sumMin' || key === 'sumMax') {
      if (typeof v[key] === 'string' && /^\d{0,3}$/.test(v[key] as string)) out[key] = v[key] as string;
    } else if (Array.isArray(v[key])) out[key] = (v[key] as unknown[]).filter((n): n is number => Number.isInteger(n));
  }
  return out;
}

export const pickConditions = (f: Filters): Conditions => readConditions(f)!;
export const sameConditions = (a: Conditions, b: Conditions) =>
  (Object.keys(NO_CONDITIONS) as (keyof Conditions)[]).every(k => String([a[k]].flat().sort()) === String([b[k]].flat().sort()));

export function toRules(c: Conditions): Rules {
  const num = (s: string) => (s === '' ? undefined : Number(s));
  const { sumMin, sumMax, ...lists } = c;
  return { ...lists, sumMin: num(sumMin), sumMax: num(sumMax) };
}
