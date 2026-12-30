import { useCallback, useEffect, useRef } from 'react';

/** Returns a debounced wrapper that always invokes the latest `fn`. */
export function useDebounce(fn: (...args: any[]) => void, delay: number) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const debounced = useCallback((...args: unknown[]) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => fnRef.current(...args), delay);
  }, [delay]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  return debounced;
}