import { listLanguageNames } from '@rbs/app';

/** Each language the Language setting offers, with its name. The test languages join when the address asks, as in `?pseudo-languages` (12 §8). */
export const OFFERED_LANGUAGES = listLanguageNames(
  new URLSearchParams(location.search).has('pseudo-languages'),
);
