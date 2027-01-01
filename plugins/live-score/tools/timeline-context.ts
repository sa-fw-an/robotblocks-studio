import { createContext } from 'react';
import { EVEN_TIMELINE } from '../timeline';
import type { Timeline } from '../timeline';

/** The timeline every staff of the score is drawn along, so they all line up. */
export const TimelineContext = createContext<Timeline>(EVEN_TIMELINE);
