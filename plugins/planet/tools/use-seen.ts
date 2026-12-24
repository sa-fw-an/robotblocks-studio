import { useEffect, useRef, useState } from 'react';

/** True once the element has come into view, and from then on. */
export function useSeen() {
  const place = useRef<HTMLSpanElement>(null);
  const [isSeen, setSeen] = useState(false);
  useEffect(() => {
    if (place.current === null) return undefined;
    const watch = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) setSeen(true);
    });
    watch.observe(place.current);
    return () => {
      watch.disconnect();
    };
  }, []);
  return { place, isSeen };
}
