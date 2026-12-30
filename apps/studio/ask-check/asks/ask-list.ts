import type { AskGroup } from '../ask-types';
import { APP_ASKS } from './app-asks';
import { BLOCKS } from './blocks';
import { CHANGES } from './changes';
import { FIXES } from './fixes';
import { PICTURES } from './pictures';
import { SONGS } from './songs';
import { CANT_DO, HOSTILE, QUESTIONS } from './word-asks';

/** Every ask, by group, in the order they are asked. */
export const ASK_GROUPS: readonly AskGroup[] = [
  SONGS,
  PICTURES,
  BLOCKS,
  CHANGES,
  FIXES,
  APP_ASKS,
  QUESTIONS,
  CANT_DO,
  HOSTILE,
];
