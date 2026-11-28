import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

type AdConfig = { client: string; slots: { sidebar: string; content: string }; enabled: boolean };
const empty: AdConfig = { client: '', slots: { sidebar: '', content: '' }, enabled: false };
const AdContext = createContext<AdConfig>(empty);
declare global { interface Window { adsbygoogle?: Record<string, unknown>[] } }

export function AdProvider({ children }: { children: ReactNode }) {
  const [consent, setConsent] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [config, setConfig] = useState<AdConfig>(empty);
  useEffect(() => {
    setConsent(localStorage.getItem('lotto-ad-consent'));
    const reset = () => { setConsent(null); setAsking(true); };
    window.addEventListener('lotto-ad-preferences', reset);
    fetch('/api/ad-config').then(r => r.json() as Promise<AdConfig>)
      .then(d => setConfig({ ...d, enabled: d.enabled && location.hostname.endsWith('.labelpos.com') })).catch(() => {});
    return () => window.removeEventListener('lotto-ad-preferences', reset);
  }, []);
  useEffect(() => {
    if (consent !== 'yes' || !config.enabled || !config.client || document.getElementById('lotto-adsense-script')) return;
    const s = document.createElement('script');
    s.id = 'lotto-adsense-script'; s.async = true; s.crossOrigin = 'anonymous';
    s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${config.client}`;
    document.head.appendChild(s);
  }, [config, consent]);
  const decide = (v: string) => { localStorage.setItem('lotto-ad-consent', v); setConsent(v); setAsking(false); };
  return <AdContext.Provider value={{ ...config, enabled: config.enabled && consent === 'yes' }}>
    {children}
    {((config.enabled && consent === null) || asking) && <div className="consent" role="dialog" aria-label="외부 광고 서비스 설정">
      <div><b>외부 광고 서비스 설정</b><p>허용하면 Google 광고 서비스가 로드될 수 있습니다. <a href="/privacy">정보 사용 안내</a></p></div>
      <div className="row"><button type="button" className="btn" onClick={() => decide('no')}>허용하지 않음</button>
        <button type="button" className="btn primary" onClick={() => decide('yes')}>허용</button></div>
    </div>}
  </AdContext.Provider>;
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
  // 광고를 보낼 수 없을 때는 빈 상자를 남기지 않습니다.
  if (!active) return null;
  return <aside className={`ad ad-${placement}`} aria-label="광고"><span>광고</span>
    <ins ref={el} className="adsbygoogle" style={{ display: 'block' }} data-ad-client={config.client} data-ad-slot={slot} data-ad-format="auto" data-full-width-responsive="true" />
  </aside>;
}
