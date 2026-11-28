// 움직이는 효과 모음. "동작 줄이기"를 켠 사용자에게는 바로 결과를 보여줍니다.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

export const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * 추첨기처럼 숫자가 돌다가 앞에서부터 차례로 멈춥니다.
 * token 이 바뀔 때마다 실행하며, 화면에 보일 값과 아직 도는 중인지를 돌려줍니다.
 * keep 에 든 번호(고정한 번호)는 돌리지 않습니다.
 */
export function useRoll(numbers: number[], token: string | null, delay = 0, keep: number[] = []) {
  const [frame, setFrame] = useState<{ values: number[]; spinning: boolean[] } | null>(null);
  const latest = useRef({ numbers, keep });
  latest.current = { numbers, keep };
  useLayoutEffect(() => {
    if (!token || reducedMotion()) { setFrame(null); return; }
    const started = performance.now();
    const tick = () => {
      const { numbers: target, keep: held } = latest.current;
      const elapsed = performance.now() - started;
      const spinning = target.map((n, i) => !held.includes(n) && elapsed < delay + 360 + i * 110);
      if (!spinning.some(Boolean)) { clearInterval(timer); setFrame(null); return; }
      setFrame({ values: target.map((n, i) => (spinning[i] ? 1 + Math.floor(Math.random() * 45) : n)), spinning });
    };
    const timer = setInterval(tick, 60);
    tick();
    return () => clearInterval(timer);
  }, [token, delay]);
  return { values: frame?.values ?? numbers, spinning: frame?.spinning ?? numbers.map(() => false) };
}

/** 값이 바뀌면 이전 값에서 새 값까지 숫자가 올라갑니다. 처음에는 바로 보여줍니다. */
export function CountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    from.current = value;
    if (start === value || reducedMotion()) { setShown(value); return; }
    const began = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, (now - began) / 700);
      setShown(Math.round(start + (value - start) * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <>{shown.toLocaleString()}</>;
}

const COLORS = ['#fbc400', '#3a8ee6', '#ef5f5f', '#57b65a', '#a78bfa'];
/** 부모 상자 안에서만 흩날리는 축하 효과. 광고나 다른 영역을 가리지 않습니다. */
export function Confetti() {
  const [pieces, setPieces] = useState<{ left: number; delay: number; color: string; turn: number }[]>([]);
  useEffect(() => {
    if (reducedMotion()) return;
    setPieces(Array.from({ length: 28 }, (_, i) => ({ left: Math.random() * 100, delay: Math.random() * 500, color: COLORS[i % COLORS.length], turn: Math.random() * 720 - 360 })));
    const t = setTimeout(() => setPieces([]), 2600);
    return () => clearTimeout(t);
  }, []);
  return <span className="confetti" aria-hidden="true">{pieces.map((p, i) => <i key={i} style={{ left: `${p.left}%`, background: p.color, animationDelay: `${p.delay}ms`, '--turn': `${p.turn}deg` } as React.CSSProperties} />)}</span>;
}
