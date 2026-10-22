import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readPo } from './read-po.ts';
import type { PoFile } from './read-po.ts';
import { makeV3Words, translateFromV3 } from './v3-word-match.ts';
import type { V3Words } from './v3-word-match.ts';

// Turns Music Blocks v3's human translations into our text files (09 §9.1). Keys v3 lacks fall back to English.
// Run: node scripts/import-v3-translations.ts <path to mbv3/po>

type Language = { v3File: string; code: string; name: string; direction: 'ltr' | 'rtl' };
type Words = { [key: string]: string | Words };
type Count = { keys: number; labels: number };

// v3's Aymara file holds the Quechua words, and its Georgian file names no translator, so neither is here.
const LANGUAGES: Language[] = [
  { v3File: 'az', code: 'az', name: 'Azərbaycanca', direction: 'ltr' },
  { v3File: 'bn', code: 'bn', name: 'বাংলা', direction: 'ltr' },
  { v3File: 'de', code: 'de', name: 'Deutsch', direction: 'ltr' },
  { v3File: 'fr', code: 'fr', name: 'Français', direction: 'ltr' },
  { v3File: 'gug', code: 'gug', name: 'Avañeʼẽ', direction: 'ltr' },
  { v3File: 'he', code: 'he', name: 'עברית', direction: 'rtl' },
  { v3File: 'hi', code: 'hi', name: 'हिन्दी', direction: 'ltr' },
  { v3File: 'ibo', code: 'ig', name: 'Igbo', direction: 'ltr' },
  { v3File: 'it', code: 'it', name: 'Italiano', direction: 'ltr' },
  { v3File: 'ja', code: 'ja', name: '日本語', direction: 'ltr' },
  { v3File: 'ko', code: 'ko', name: '한국어', direction: 'ltr' },
  { v3File: 'mr', code: 'mr', name: 'मराठी', direction: 'ltr' },
  { v3File: 'pt', code: 'pt-BR', name: 'Português (Brasil)', direction: 'ltr' },
  { v3File: 'quz', code: 'quz', name: 'Runasimi', direction: 'ltr' },
  { v3File: 'ta', code: 'ta', name: 'தமிழ்', direction: 'ltr' },
  { v3File: 'te', code: 'te', name: 'తెలుగు', direction: 'ltr' },
  { v3File: 'th', code: 'th', name: 'ไทย', direction: 'ltr' },
  { v3File: 'tr', code: 'tr', name: 'Türkçe', direction: 'ltr' },
  { v3File: 'ur', code: 'ur', name: 'اردو', direction: 'rtl' },
  { v3File: 'zh_CN', code: 'zh-CN', name: '简体中文', direction: 'ltr' },
  { v3File: 'zh_TW', code: 'zh-TW', name: '繁體中文', direction: 'ltr' },
];

const PO_FIELDS_WITH_PEOPLE = ['Last-Translator', 'Contributing-Editor'];
const NAME_WITH_YEAR = /^(.+), \d{4}\.?$/;
const EMAIL = /\s*<[^>]*>/g;

// Each words folder, by its topic: the base's, the preset cards' and each plugin's.
function listWordsFolders(): Record<string, string> {
  const folders: Record<string, string> = {
    app: 'base/app/text',
    presets: 'apps/studio/src/presets/text',
  };
  for (const plugin of readdirSync('plugins')) folders[plugin] = join('plugins', plugin, 'text');
  return folders;
}

function readWords(path: string): Words {
  // Checked by the translations test: every words file is an object of words.
  return JSON.parse(readFileSync(path, 'utf8')) as Words;
}

function translateWords(
  english: Words,
  keyStart: string,
  v3Words: V3Words,
  language: string,
): Words {
  const translated: Words = {};
  for (const [key, value] of Object.entries(english)) {
    const fullKey = `${keyStart}.${key}`;
    const words =
      typeof value === 'string'
        ? translateFromV3(fullKey, value, v3Words, language)
        : translateWords(value, fullKey, v3Words, language);
    if (words !== undefined && (typeof words === 'string' || Object.keys(words).length > 0)) {
      translated[key] = words;
    }
  }
  return dropSharedWords(translated, english);
}

// Two choices side by side, like the palettes Rhythm and Meter, must not end up with the same words.
function dropSharedWords(translated: Words, english: Words): Words {
  const kept: Words = {};
  for (const [key, words] of Object.entries(translated)) {
    const isShared = Object.entries(translated).some(
      ([otherKey, otherWords]) =>
        typeof words === 'string' && otherWords === words && english[otherKey] !== english[key],
    );
    if (!isShared) kept[key] = words;
  }
  return kept;
}

// A block's label goes only with a name for each of its slots (09 §9.4), so a label without them is dropped.
function dropLabelsWithoutSlots(translated: Words, english: Words): Words {
  const kept: Words = {};
  for (const [block, entry] of Object.entries(translated)) {
    const englishEntry = english[block];
    if (typeof entry === 'string' || typeof englishEntry !== 'object') {
      kept[block] = entry;
      continue;
    }
    const slots = typeof entry.slots === 'object' ? entry.slots : {};
    const wanted = typeof englishEntry.slots === 'object' ? Object.keys(englishEntry.slots) : [];
    const withoutLabel = Object.fromEntries(
      Object.entries(entry).filter(([key]) => key !== 'label'),
    );
    const keptEntry = wanted.every((slot) => slot in slots) ? entry : withoutLabel;
    if (Object.keys(keptEntry).length > 0) kept[block] = keptEntry;
  }
  return kept;
}

function countWords(words: Words): number {
  return Object.values(words).reduce<number>((count, value) => {
    return count + (typeof value === 'string' ? 1 : countWords(value));
  }, 0);
}

function countLabels(words: Words): number {
  return Object.values(words).filter((entry) => typeof entry === 'object' && 'label' in entry)
    .length;
}

function countAll(filesByTopic: Record<string, Words>): Count {
  const count = { keys: 0, labels: 0 };
  for (const [topic, words] of Object.entries(filesByTopic)) {
    count.keys += countWords(words);
    if (topic !== 'app' && topic !== 'presets') count.labels += countLabels(words);
  }
  return count;
}

function translateAll(englishByTopic: Record<string, Words>, poFile: PoFile, language: string) {
  const v3Words = makeV3Words(poFile.translations);
  const translatedByTopic: Record<string, Words> = {};
  for (const [topic, english] of Object.entries(englishByTopic)) {
    const translated = translateWords(english, topic, v3Words, language);
    translatedByTopic[topic] = dropLabelsWithoutSlots(translated, english);
  }
  return translatedByTopic;
}

function writeLanguage(language: Language, translatedByTopic: Record<string, Words>): void {
  const window = translatedByTopic.app?.window;
  translatedByTopic.app = {
    ...translatedByTopic.app,
    window: {
      ...(typeof window === 'object' ? window : {}),
      languageName: language.name,
      direction: language.direction,
    },
  };
  for (const [topic, folder] of Object.entries(listWordsFolders())) {
    const words = translatedByTopic[topic] ?? {};
    writeFileSync(join(folder, `${language.code}.json`), `${JSON.stringify(words, null, 2)}\n`);
  }
}

function listPeople(poFile: PoFile): string[] {
  const fromFields = PO_FIELDS_WITH_PEOPLE.map((field) => poFile.headerFields[field] ?? '');
  const fromComments = poFile.headerComments.map((line) => NAME_WITH_YEAR.exec(line)?.[1] ?? '');
  return [...fromFields, ...fromComments]
    .map((person) => person.replaceAll(EMAIL, '').trim())
    .filter((person) => person !== '');
}

function writeCredits(poFiles: Map<string, PoFile>): void {
  const lines = [
    '# Translators',
    '',
    'The words in each `text/<language>.json` file other than English, Spanish and Arabic come from the human translations of [Music Blocks v3](https://github.com/sugarlabs/musicblocks) (`po/*.po`, AGPL-3.0-or-later). `scripts/import-v3-translations.ts` copies them. Thank you to everyone who translated Music Blocks:',
    '',
  ];
  for (const language of LANGUAGES) {
    const people = [...new Set(listPeople(poFiles.get(language.v3File) ?? readPo('')))];
    lines.push(
      `- **${language.name}** (\`${language.code}\`, v3's \`po/${language.v3File}.po\`): ${people.join('; ')}`,
    );
  }
  writeFileSync('TRANSLATORS.md', `${lines.join('\n')}\n`);
}

function percent(part: number, whole: number): string {
  return `${Math.round((100 * part) / whole)}%`.padStart(5);
}

function importAll(poFolder: string): void {
  const englishByTopic: Record<string, Words> = {};
  for (const [topic, folder] of Object.entries(listWordsFolders())) {
    englishByTopic[topic] = readWords(join(folder, 'en.json'));
  }
  const total = countAll(englishByTopic);
  const poFiles = new Map<string, PoFile>();
  process.stdout.write('v3 file   keys  labels\n');
  for (const fileName of readdirSync(poFolder)
    .filter((name) => name.endsWith('.po'))
    .toSorted()) {
    const v3File = fileName.replace(/\.po$/, '');
    const poFile = readPo(readFileSync(join(poFolder, fileName), 'utf8'));
    poFiles.set(v3File, poFile);
    const language = LANGUAGES.find((candidate) => candidate.v3File === v3File);
    const translatedByTopic = translateAll(
      englishByTopic,
      poFile,
      language?.code ?? v3File.replaceAll('_', '-'),
    );
    const count = countAll(translatedByTopic);
    const added = language === undefined ? '' : `  added as ${language.code}`;
    process.stdout.write(
      `${v3File.padEnd(8)}${percent(count.keys, total.keys)}  ${percent(count.labels, total.labels)}${added}\n`,
    );
    if (language !== undefined) writeLanguage(language, translatedByTopic);
  }
  writeCredits(poFiles);
}

const poFolder = process.argv[2];
if (poFolder === undefined) throw new Error('Give the path to mbv3/po');
importAll(poFolder);
