import { validNumbers } from './lotto';

/**
 * 로또 용지 QR 주소(…?v=1251q010203040506m…1234567890)에서 회차와 게임 번호를 읽습니다.
 * 읽을 수 없으면 null을 돌려주며, 번호를 짐작해서 채우지 않습니다.
 */
export function parseTicketQr(text: string) {
  const m = /[?&]v=(\d{4})((?:[a-z]\d{12}){1,5})/i.exec(text.trim());
  if (!m) return null;
  const games = [...m[2].matchAll(/[a-z](\d{12})/gi)].map(g => g[1].match(/\d{2}/g)!.map(Number).sort((a, b) => a - b));
  if (!games.every(validNumbers)) return null;
  return { round: Number(m[1]), games };
}
