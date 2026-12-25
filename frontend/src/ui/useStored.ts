import { useCallback, useState } from 'react';

/** State remembered between visits where the browser allows it. */
export function useStored<T extends string>(key: string, options: readonly T[], initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = localStorage.getItem(key) as T | null;
      return saved && options.includes(saved) ? saved : initial;
    } catch {
      return initial;
    }
  });
  const store = useCallback(
    (next: T) => {
      setValue(next);
      try {
        localStorage.setItem(key, next);
      } catch {
        // Blocked storage only costs the visitor their preference.
      }
    },
    [key],
  );
  return [value, store] as const;
}
