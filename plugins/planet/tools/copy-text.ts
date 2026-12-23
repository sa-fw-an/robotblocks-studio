import { useEffect, useState } from 'react';

// Long enough to read, then the button offers to copy again.
const COPIED_SHOWN_MS = 2500;

type Copying = 'ready' | 'copied' | 'refused';

/** Copies text. Gives back false when it can't: some browsers refuse, and a page on plain http has no clipboard. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** How a Copy button is doing. It says that it copied for a moment only. */
export function useCopying() {
  const [copying, setCopying] = useState<Copying>('ready');
  useEffect(() => {
    if (copying !== 'copied') return undefined;
    const timer = setTimeout(() => {
      setCopying('ready');
    }, COPIED_SHOWN_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [copying]);
  return { copying, setCopying };
}
