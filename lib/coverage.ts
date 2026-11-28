import { TOTAL, choose } from './analysis';

/** 한 게임이 3개 이상 맞을(5등 이상) 경우의 수 */
export const WIN_COMBOS = choose(6, 3) * choose(39, 3) + choose(6, 4) * choose(39, 2) + choose(6, 5) * 39 + 1;
export const P_SINGLE = WIN_COMBOS / TOTAL;

/** 번호가 하나도 겹치지 않는 n게임(1~7) 중 하나라도 5등 이상일 확률. 8,145,060개 전수 계산과 같은 값입니다. */
export function coverageDisjoint(games: number) {
  // 당첨번호 6개가 각 게임(6칸)에 2개 이하로만 들어가는 경우의 수를 빼서 구합니다.
  let ways = [1, 0, 0, 0, 0, 0, 0];
  for (let g = 0; g < games; g++) {
    const next = [0, 0, 0, 0, 0, 0, 0];
    for (let used = 0; used <= 6; used++) for (let k = 0; k <= 2 && used + k <= 6; k++) next[used + k] += ways[used] * choose(6, k);
    ways = next;
  }
  const rest = 45 - games * 6;
  const none = ways.reduce((a, w, used) => a + w * choose(rest, 6 - used), 0);
  return 1 - none / TOTAL;
}
/** 겹침을 신경 쓰지 않고 무작위로 고른 n게임의 평균 */
export const coverageRandom = (games: number) => 1 - (1 - P_SINGLE) ** games;
