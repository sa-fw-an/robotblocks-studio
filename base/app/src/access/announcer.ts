/** Polite words wait until the screen reader is free; assertive words, like errors, cut in (08 §14). */
export type Loudness = 'polite' | 'assertive';

/** What each of the two live regions says right now. */
type Announcements = Record<Loudness, string>;

/** The app's one shared voice for screen readers (09 §13.1). Everything speaks through `announce`. */
export type Announcer = {
  announce: (words: string, loudness?: Loudness) => void;
  read(): Announcements;
  subscribe(listener: () => void): () => void;
};

// A screen reader stays quiet when a live region gets the same words again, so every other repeat ends in a space.
function makeDifferent(words: string, before: string): string {
  return words === before ? `${words}\u00A0` : words;
}

/** Makes the announcer. Words announced in the same moment are merged into one message (08 §14). */
export function makeAnnouncer(): Announcer {
  let announcements: Announcements = { polite: '', assertive: '' };
  const waiting: Record<Loudness, string[]> = { polite: [], assertive: [] };
  const listeners = new Set<() => void>();

  function speakWaiting(loudness: Loudness): void {
    const words = waiting[loudness].join('. ');
    waiting[loudness] = [];
    announcements = { ...announcements, [loudness]: makeDifferent(words, announcements[loudness]) };
    for (const listener of listeners) listener();
  }

  return {
    announce: (words, loudness = 'polite') => {
      waiting[loudness].push(words);
      if (waiting[loudness].length > 1) return;
      queueMicrotask(() => {
        speakWaiting(loudness);
      });
    },
    read: () => announcements,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
