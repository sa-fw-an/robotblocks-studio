import { useCallback, useState } from 'react';

// About one row of cards, so a picture is there by the time it scrolls into view.
const HOW_NEAR = '200px';

/** True once the element with `place` as its ref has come near the view, and from then on. For what is slow to read or draw. */
export function useSeen() {
  const [isSeen, setSeen] = useState(false);
  const place = useCallback((element: HTMLElement) => {
    const watch = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setSeen(true);
      },
      { scrollMargin: HOW_NEAR },
    );
    watch.observe(element);
    return () => {
      watch.disconnect();
    };
  }, []);
  return { place, isSeen };
}
