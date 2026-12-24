import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

export function useMedia(query: string): boolean {
  const subscribe = useCallback(
    (notify: () => void) => {
      const media = matchMedia(query);
      media.addEventListener('change', notify);
      return () => media.removeEventListener('change', notify);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => matchMedia(query).matches);
}

/** Kept between visits where the browser allows it. A blocked or full storage is not an error here. */
export function useStored(key: string): [string, (value: string) => void] {
  const [value, setValue] = useState(() => {
    try {
      return localStorage.getItem(key) ?? '';
    } catch {
      return '';
    }
  });
  const store = useCallback(
    (next: string) => {
      setValue(next);
      try {
        if (next) localStorage.setItem(key, next);
        else localStorage.removeItem(key);
      } catch {
        // Nothing depends on it.
      }
    },
    [key],
  );
  return [value, store];
}

/** Takes a file dropped anywhere on the page. Returns whether one is being carried over it. */
export function useDrop(onFile: (file: File) => void): boolean {
  const [hovering, setHovering] = useState(false);
  const latest = useRef(onFile);
  useEffect(() => {
    latest.current = onFile;
  });
  useEffect(() => {
    const control = new AbortController();
    const listen = (type: 'dragenter' | 'dragleave' | 'dragover' | 'drop', handle: (event: DragEvent) => void) =>
      addEventListener(type, handle, { signal: control.signal });
    const carriesFile = (event: DragEvent) => event.dataTransfer?.types.includes('Files') ?? false;
    let depth = 0;

    listen('dragenter', (event) => carriesFile(event) && setHovering(++depth > 0));
    listen('dragleave', (event) => carriesFile(event) && setHovering(--depth > 0));
    listen('dragover', (event) => carriesFile(event) && event.preventDefault());
    listen('drop', (event) => {
      if (!carriesFile(event)) return;
      event.preventDefault();
      depth = 0;
      setHovering(false);
      const file = event.dataTransfer?.files[0];
      if (file) latest.current(file);
    });
    return () => control.abort();
  }, []);
  return hovering;
}
