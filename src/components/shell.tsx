import { BarChart3, Bookmark, History, Moon, ScanLine, Sparkles, Sun } from 'lucide-react';
import { useBox } from '../data';

const nav = [
  { href: '/', label: '번호 뽑기', icon: Sparkles },
  { href: '/check', label: '당첨 확인', icon: ScanLine },
  { href: '/history', label: '당첨 기록', icon: History },
  { href: '/stats', label: '통계', icon: BarChart3 },
  { href: '/saved', label: '보관함', icon: Bookmark },
];
const more = [['/probability', '확률 계산'], ['/guides', '가이드']];
const active = (path: string, href: string) => (href === '/' ? path === '/' : path.startsWith(href));

function toggleTheme() {
  const root = document.documentElement;
  const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  const apply = () => {
    root.dataset.theme = dark ? 'light' : 'dark';
    localStorage.setItem('lotto-theme', root.dataset.theme);
  };
  const doc = document as Document & { startViewTransition?: (f: () => void) => void };
  if (doc.startViewTransition) doc.startViewTransition(apply); else apply();
}

export function Header({ path }: { path: string }) {
  const { tickets } = useBox();
  return <header className="topbar"><div className="wrap">
    <a className="brand" href="/"><span className="mark" aria-hidden="true"><i /><i /><b>6</b></span><span>로또<em>노트</em></span></a>
    <nav aria-label="주 메뉴">
      {nav.slice(0, 4).map(n => <a key={n.href} href={n.href} aria-current={active(path, n.href) ? 'page' : undefined}>{n.label}</a>)}
      {more.map(([href, label]) => <a key={href} href={href} aria-current={active(path, href) ? 'page' : undefined}>{label}</a>)}
    </nav>
    <div className="top-actions">
      <a className="btn box-link" href="/saved"><Bookmark size={16} />보관함{tickets.length > 0 && <em>{tickets.length}</em>}</a>
      <button type="button" className="icon" onClick={toggleTheme} aria-label="밝은 화면과 어두운 화면 바꾸기"><Sun className="sun" size={18} /><Moon className="moon" size={18} /></button>
    </div>
  </div></header>;
}

export function BottomNav({ path }: { path: string }) {
  return <nav className="bottom-nav" aria-label="빠른 메뉴">
    {nav.map(({ href, label, icon: Icon }) => <a key={href} href={href} aria-current={active(path, href) ? 'page' : undefined}><Icon size={21} />{label}</a>)}
  </nav>;
}

export function Footer() {
  return <footer className="footer wrap">
    <p><b>로또노트</b> 독립적인 로또 6/45 통계·교육 서비스</p>
    <nav aria-label="하단 메뉴">
      <a href="/probability">확률 계산</a><a href="/guides">분석 가이드</a><a href="/methods">추천 방식</a>
      <a href="/about">서비스 소개 · 데이터 기준</a><a href="/privacy">개인정보처리방침</a><a href="/terms">이용약관</a>
    </nav>
    <p className="muted">모든 6개 번호 조합의 1등 확률은 1/8,145,060으로 같습니다. 어떤 추천 방식도 당첨번호를 예측하지 못합니다.
      번호를 만들거나 저장하는 것은 복권 구매가 아니며, 실제 결과는 동행복권에서 확인하세요.</p>
    <p className="muted"><a href="https://www.dhlottery.co.kr/lt645/result" target="_blank" rel="noreferrer">동행복권 추첨 결과</a> ·{' '}
      <a href="https://github.com/smok95/lotto" target="_blank" rel="noreferrer">과거 기록 공개 데이터</a> · © 2026 LOTTO NOTE</p>
  </footer>;
}
