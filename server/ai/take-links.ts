import type { LearnLink } from './learn-links.ts';

// Each count has a most, so an answer of 40,000 brackets or dots can't keep the server busy for seconds.
const MARKDOWN_LINK = /\[([^[\]]{1,1000})\]\(([^)\s]{1,2000})\)/g;
// An address as people and models write it: with http or www, a name with a usual ending like example.com,
// or any name with a path, like example.zone/page. Code like mouse.forward(100) is none of these.
const BARE_ADDRESS =
  /(?:https?:\/\/|www\.)[^\s)\]"]+|(?<![\p{L}\p{N}_])(?:[\p{L}\p{N}_-]{1,63}\.){1,10}(?:(?:app|biz|cn|co|com|dev|edu|gg|gov|info|io|link|ly|me|net|online|org|ru|shop|site|tk|top|tv|uk|xyz)(?![\p{L}\p{N}_(])[^\s)\]"]*|[a-z]{2,}\/[^\s)\]"]+)/giu;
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
  const plainWords = text.replace(MARKDOWN_LINK, (_whole, words: string, url: string) => {
    if (findOffered(url) !== undefined) addOnce(links, { title: words, url });
    return words;
  });
  const withoutAddresses = plainWords.replace(BARE_ADDRESS, (whole) => {
    const ending = SENTENCE_END.exec(whole)?.[0] ?? '';
    const found = findOffered(whole.slice(0, whole.length - ending.length));
    if (found !== undefined) addOnce(links, found);
    return ending;
  });
  return { text: withoutAddresses.replace(/[ \t]{2,}/g, ' ').trim(), links };
}

/** The model's words with no address in them, for a tool that offers no places to learn more. */
export function withoutLinks(text: string): string {
  return takeLinks(text, []).text;
}
