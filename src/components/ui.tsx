import { useEffect, useState, type ReactNode } from 'react';
import { ALL } from '../../lib/lotto';

export const ballTone = (n: number) => (n <= 10 ? 'y' : n <= 20 ? 'b' : n <= 30 ? 'r' : n <= 40 ? 'k' : 'g');
export function Ball({ n, size, dim, delay, rolling }: { n: number; size?: 'sm' | 'lg'; dim?: boolean; delay?: number; rolling?: boolean }) {
  return <span className={`ball ${ballTone(n)}${size ? ` ${size}` : ''}${dim ? ' dim' : ''}${delay !== undefined ? ' pop' : ''}${rolling ? ' rolling' : ''}`}
    style={delay !== undefined ? { animationDelay: `${delay}ms` } : undefined}>{n}</span>;
}
export function Balls({ numbers, bonus, size, match, animate }: { numbers: number[]; bonus?: number; size?: 'sm' | 'lg'; match?: number[]; animate?: number }) {
  return <span className="balls" role="img" aria-label={`번호 ${numbers.join(', ')}${bonus ? `, 보너스 ${bonus}` : ''}`}>
    {numbers.map((n, i) => <Ball n={n} key={n} size={size} dim={!!match && !match.includes(n)} delay={animate !== undefined ? animate + i * 45 : undefined} />)}
    {bonus !== undefined && <><i className="plus">+</i><Ball n={bonus} size={size} /></>}
  </span>;
}

export function Segmented<T extends string | number>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return <div className="seg" role="group" aria-label={label}>
    {options.map(([v, text]) => <button type="button" key={String(v)} aria-pressed={v === value} onClick={() => onChange(v)}>{text}</button>)}
  </div>;
}
export function Switch({ checked, onChange, children, hint }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode; hint?: ReactNode }) {
  return <label className="switch">
    <span><b>{children}</b>{hint && <small>{hint}</small>}</span>
    <input type="checkbox" role="switch" checked={checked} onChange={e => onChange(e.target.checked)} />
    <i aria-hidden="true" />
  </label>;
}
export function NumberGrid({ state, onPick }: { state: (n: number) => '' | 'on' | 'off'; onPick: (n: number) => void }) {
  return <div className="numgrid">
    {ALL.map(n => { const s = state(n); return <button type="button" key={n} className={`${s} ${s === 'on' ? ballTone(n) : ''}`} aria-pressed={s !== ''}
      aria-label={`${n}번${s === 'on' ? ' 선택됨' : s === 'off' ? ' 제외됨' : ''}`} onClick={() => onPick(n)}>{n}</button>; })}
  </div>;
}
export function Bars({ items, total, unit = '%' }: { items: { label: string; count: number }[]; total: number; unit?: '%' | '회' }) {
  const max = Math.max(1, ...items.map(i => i.count));
  return <div className="bars">
    {items.map(i => <div key={i.label}><span>{i.label}</span><span className="track"><i style={{ width: `${(i.count / max) * 100}%` }} /></span>
      <b>{unit === '회' ? `${i.count.toLocaleString()}회` : `${total ? Math.round((i.count / total) * 100) : 0}%`}</b></div>)}
  </div>;
}
export function PageTitle({ title, children, aside }: { title: string; children?: ReactNode; aside?: ReactNode }) {
  return <header className="page-title"><div><h1>{title}</h1>{children && <p>{children}</p>}</div>{aside}</header>;
}

/* ---------- 알림 ---------- */
type Note = { id: number; text: string; action?: { label: string; run: () => void } };
let push: ((n: Note) => void) | undefined;
export function toast(text: string, action?: Note['action']) { push?.({ id: Date.now() + Math.random(), text, action }); }
export function Toaster() {
  const [note, setNote] = useState<Note | null>(null);
  useEffect(() => { push = setNote; return () => { push = undefined; }; }, []);
  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(null), note.action ? 6000 : 2600);
    return () => clearTimeout(t);
  }, [note]);
  return <div className="toast-wrap" role="status" aria-live="polite">
    {note && <div className="toast" key={note.id}>{note.text}
      {note.action && <button type="button" onClick={() => { note.action!.run(); setNote(null); }}>{note.action.label}</button>}</div>}
  </div>;
}
export async function copyText(text: string, done = '복사했습니다.') {
  try { await navigator.clipboard.writeText(text); toast(done); } catch { toast('복사 권한이 없습니다. 직접 선택해 복사해주세요.'); }
}
