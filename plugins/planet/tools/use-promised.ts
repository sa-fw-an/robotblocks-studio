import { useEffect, useState } from 'react';

/** What `make` gives, made again only when `name` changes: undefined while it is made, null when it fails. */
export function usePromised<Value>(make: () => Promise<Value | null | undefined>, name: string) {
  const [made, setMade] = useState<Value | null | undefined>(undefined);
  useEffect(() => {
    let isShown = true;
    void make().then(
      (value) => {
        if (isShown) setMade(value);
      },
      () => {
        if (isShown) setMade(null);
      },
    );
    return () => {
      isShown = false;
    };
    // The value changes only with its name; `make` is a new function on every draw.
  }, [name]);
  return made;
}
