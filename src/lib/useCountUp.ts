import { useEffect, useRef, useState } from 'react';

/** Eases a number from its previous value to the new one. Respects reduced motion. */
export function useCountUp(target: number | null, ms = 900): number | null {
  const [value, setValue] = useState<number | null>(target);
  const from = useRef<number>(0);
  useEffect(() => {
    if (target === null) { setValue(null); return; }
    const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) { setValue(target); from.current = target; return; }
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.max(0, Math.min(1, (now - start) / ms));
      const e = 1 - Math.pow(1 - t, 3);
      setValue(a + (target - a) * e);
      if (t < 1) raf = requestAnimationFrame(tick);
      else from.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return value;
}
