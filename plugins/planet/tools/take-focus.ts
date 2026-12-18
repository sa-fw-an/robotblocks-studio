import { useEffect, useRef } from 'react';
import { useFocusReturn } from '@rbs/plugin-api';

/** A layer that covers the window takes the focus as it opens, and gives it back as it closes. */
export function useTakeFocus() {
  const layer = useRef<HTMLElement>(null);
  useFocusReturn();
  useEffect(() => {
    layer.current?.focus();
  }, []);
  return layer;
}
