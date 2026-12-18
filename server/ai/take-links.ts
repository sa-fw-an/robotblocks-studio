import type { LearnLink } from './learn-links.ts';

const MARKDOWN_LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;
const BARE_ADDRESS = /https?:\/\/[^\s)\]]+/g;
// A full stop or comma after an address ends the sentence, not the address.
const SENTENCE_END = /[.,;:!?]+$/;

/** The model's words with every link taken out, and the checked links it chose. */
export type TakenLinks = { text: string; links: LearnLink[] };

function addOnce(links: LearnLink[], link: LearnLink): void {
  if (!links.some((taken) => taken.url === link.url)) links.push(link);
}

/** Takes the links out of the model's words: a checked place's link keeps its words and goes to the
 * list; any other keeps only its words, since models make up addresses. */
export function takeLinks(text: string, offered: readonly LearnLink[]): TakenLinks {
  const links: LearnLink[] = [];
  const findOffered = (url: string) => offered.find((link) => link.url === url);
  const withoutLinks = text.replace(MARKDOWN_LINK, (_whole, words: string, url: string) => {
    if (findOffered(url) !== undefined) addOnce(links, { title: words, url });
    return words;
  });
  const withoutAddresses = withoutLinks.replace(BARE_ADDRESS, (whole) => {
    const ending = SENTENCE_END.exec(whole)?.[0] ?? '';
    const found = findOffered(whole.slice(0, whole.length - ending.length));
    if (found !== undefined) addOnce(links, found);
    return ending;
  });
  return { text: withoutAddresses.replace(/[ \t]{2,}/g, ' ').trim(), links };
}
