/** One gettext .po file: its header's fields, its opening comment lines, and each English text with its translation. */
export type PoFile = {
  headerFields: Record<string, string>;
  headerComments: string[];
  translations: Map<string, string>;
};

type Entry = { msgid: string; msgstr: string; isFuzzy: boolean };

const ESCAPES: Record<string, string> = { n: '\n', t: '\t', '"': '"', '\\': '\\' };

// A .po text is in double quotes, with C-style escapes like \" and \n.
function unquote(quoted: string): string {
  return quoted.slice(1, -1).replaceAll(/\\(.)/g, (_escape, letter: string) => {
    return ESCAPES[letter] ?? letter;
  });
}

// Each entry is `msgid "..."` then `msgstr "..."`, and a long text goes on in quotes on the next lines.
// A `#, fuzzy` comment just before an entry marks it as a guess.
function readEntries(lines: string[]): Entry[] {
  const entries: Entry[] = [];
  let isFuzzy = false;
  let field: 'msgid' | 'msgstr' = 'msgid';
  for (const line of lines) {
    if (line.startsWith('#, ') && line.includes('fuzzy')) isFuzzy = true;
    if (line.startsWith('msgid ')) {
      entries.push({ msgid: '', msgstr: '', isFuzzy });
      isFuzzy = false;
      field = 'msgid';
    }
    if (line.startsWith('msgstr ')) field = 'msgstr';
    const entry = entries.at(-1);
    const quoted = line.slice(line.indexOf('"'));
    if (entry !== undefined && !line.startsWith('#') && quoted.startsWith('"')) {
      entry[field] += unquote(quoted);
    }
  }
  return entries;
}

function readHeaderFields(headerText: string): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const line of headerText.split('\n')) {
    const colon = line.indexOf(':');
    if (colon > 0) fields[line.slice(0, colon).trim()] = line.slice(colon + 1).trim();
  }
  return fields;
}

/** Reads a .po file. Fuzzy entries are guesses waiting for a translator, so they are left out, like empty ones. */
export function readPo(fileText: string): PoFile {
  const lines = fileText.split('\n').map((line) => line.trim());
  // The header's comments may sit above or below its `msgid ""`, so they end where the second entry starts.
  const secondEntry = lines.findIndex(
    (line, index) => line.startsWith('msgid ') && index > lines.indexOf('msgid ""'),
  );
  const [header, ...entries] = readEntries(lines);
  const translations = new Map<string, string>();
  for (const entry of entries) {
    if (entry.isFuzzy || entry.msgstr.trim() === '' || translations.has(entry.msgid)) continue;
    translations.set(entry.msgid, entry.msgstr);
  }
  return {
    headerFields: readHeaderFields(header?.msgstr ?? ''),
    headerComments: lines
      .slice(0, secondEntry)
      .filter((line) => line.startsWith('# '))
      .map((line) => line.slice(2)),
    translations,
  };
}
