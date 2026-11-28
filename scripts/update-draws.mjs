// 당첨 기록을 최신으로 갱신합니다. 실패해도 기존 data/draws.json 을 그대로 씁니다.
import { readFile, writeFile } from 'node:fs/promises';

const FILE = new URL('../data/draws.json', import.meta.url);
const get = async url => {
  const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
};
const valid = d => Number.isInteger(d.round) && d.numbers?.length === 6 && new Set(d.numbers).size === 6
  && [...d.numbers, d.bonus].every(n => Number.isInteger(n) && n >= 1 && n <= 45) && !d.numbers.includes(d.bonus)
  && /^\d{4}-\d{2}-\d{2}$/.test(d.date);

export async function updateDraws() {
  const saved = JSON.parse(await readFile(FILE, 'utf8'));
  const map = new Map(saved.map(d => [d.round, d]));
  const put = d => { if (valid(d)) map.set(d.round, { ...map.get(d.round), ...JSON.parse(JSON.stringify(d)) }); };
  try {
    for (const d of await get('https://smok95.github.io/lotto/results/all.json')) {
      put({ round: d.draw_no, date: String(d.date).slice(0, 10), numbers: [...(d.numbers ?? [])].sort((a, b) => a - b), bonus: d.bonus_no,
        prize: d.divisions?.[0]?.prize, winners: d.divisions?.[0]?.winners,
        sales: d.total_sales_amount || undefined,
        w3: d.divisions?.[2]?.winners });
    }
  } catch (e) { console.warn('공개 기록을 받지 못해 저장본을 사용합니다:', e.message); }
  const draws = [...map.values()].sort((a, b) => b.round - a.round);
  if (draws.length < saved.length) throw new Error('갱신 결과가 기존보다 적어 중단합니다.');
  await writeFile(FILE, '[\n' + draws.map(d => JSON.stringify(d)).join(',\n') + '\n]\n');
  return { count: draws.length, latest: draws[0].round, added: draws.length - saved.length };
}

if (process.argv[1]?.endsWith('update-draws.mjs')) console.log(await updateDraws());
