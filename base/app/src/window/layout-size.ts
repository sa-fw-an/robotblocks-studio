import { useMediaQuery } from './use-media-query';

export const LAYOUT_SIZES = ['desktop', 'tablet', 'phone'] as const;

/** The three layouts (desktop, tablet, phone), chosen by the window's size, not by the device. */
export type LayoutSize = (typeof LAYOUT_SIZES)[number];

// A phone held sideways is wide but short, so a short window gets the phone layout too.
const PHONE_QUERY = '(max-width: 599px), (max-height: 499px)';
const TABLET_QUERY = '(max-width: 1023px)';

/** Which layout the window has now. Draws again when the window changes size. */
export function useLayoutSize(): LayoutSize {
  const isPhone = useMediaQuery(PHONE_QUERY);
  const isTablet = useMediaQuery(TABLET_QUERY);
  if (isPhone) return 'phone';
  return isTablet ? 'tablet' : 'desktop';
}
