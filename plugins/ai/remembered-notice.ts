const NOTICE_KEY = 'ai.noticeClosed';

/** Whether this browser has shown Ask's notice before, and it was closed. */
export function isNoticeClosed(): boolean {
  try {
    return localStorage.getItem(NOTICE_KEY) === 'yes';
  } catch {
    // The browser refuses storage, like in a private window: the notice shows each time.
    return false;
  }
}

export function rememberNoticeClosed(): void {
  try {
    localStorage.setItem(NOTICE_KEY, 'yes');
  } catch {
    // The browser refuses storage. Ask still works, and the notice comes back next time.
  }
}
