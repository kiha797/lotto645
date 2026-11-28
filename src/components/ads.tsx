import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

type AdConfig = { client: string; slots: { sidebar: string; content: string }; enabled: boolean };
const empty: AdConfig = { client: '', slots: { sidebar: '', content: '' }, enabled: false };
const AdContext = createContext<AdConfig>(empty);
declare global { interface Window { adsbygoogle?: Record<string, unknown>[] } }

/** 방문자가 광고를 끈 경우에만 이 값이 'no' 입니다. */
export const AD_CHOICE = 'lotto-ad-consent';

export function AdProvider({ children }: { children: ReactNode }) {
  const [allowed, setAllowed] = useState(false);
  const [config, setConfig] = useState<AdConfig>(empty);
  useEffect(() => {
    const read = () => setAllowed(localStorage.getItem(AD_CHOICE) !== 'no');
    read();
    window.addEventListener('lotto-ad-preferences', read);
    // 서버가 접속 국가를 보고 유럽경제지역·영국·스위스에는 광고를 끕니다.
    fetch('/api/ad-config').then(r => r.json() as Promise<AdConfig>)
      .then(d => setConfig({ ...d, enabled: d.enabled && location.hostname.endsWith('.labelpos.com') })).catch(() => {});
    return () => window.removeEventListener('lotto-ad-preferences', read);
  }, []);
  const enabled = allowed && config.enabled && !!config.client;
  useEffect(() => {
    // 광고 영역이 없는 페이지(보관함·약관 등)에서는 광고 코드를 불러오지 않습니다.
    if (!enabled || !document.querySelector('.ad') || document.getElementById('lotto-adsense-script')) return;
    const s = document.createElement('script');
    s.id = 'lotto-adsense-script'; s.async = true; s.crossOrigin = 'anonymous';
    s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${config.client}`;
    document.head.appendChild(s);
  }, [enabled, config.client]);
  return <AdContext.Provider value={{ ...config, enabled }}>{children}</AdContext.Provider>;
}

export function AdSlot({ placement = 'content' }: { placement?: 'sidebar' | 'content' }) {
  const config = useContext(AdContext);
  const el = useRef<HTMLModElement>(null);
  const requested = useRef(false);
  const slot = config.slots[placement];
  const active = config.enabled && !!slot;
  useEffect(() => {
    if (!active || !el.current || requested.current) return;
    const observer = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting || requested.current || !el.current || el.current.clientWidth === 0) return;
      requested.current = true;
      try { (window.adsbygoogle = window.adsbygoogle ?? []).push({}); } catch { requested.current = false; }
      observer.disconnect();
    }, { rootMargin: '150px' });
    observer.observe(el.current);
    return () => observer.disconnect();
  }, [active]);
  // 광고가 아직 나가지 않을 때도 자리를 보여줍니다. (Google이 채우지 못한 광고는 CSS로 접습니다.)
  return <aside className={`ad ad-${placement}`} aria-label="광고"><span>광고</span>
    {active
      ? <ins ref={el} className="adsbygoogle" style={{ display: 'block' }} data-ad-client={config.client} data-ad-slot={slot} data-ad-format="auto" data-full-width-responsive="true" />
      : <div className="ad-placeholder">광고 게재 준비 영역</div>}
  </aside>;
}
