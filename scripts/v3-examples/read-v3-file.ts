/** A plain JSON value, as v3 files and our project files hold them. */
export type Plain = string | number | boolean | null | Plain[] | { [field: string]: Plain };

/** One block of a v3 project: `[id, name or [name, { value }], x, y, connections]`. */
export type V3Block = {
  id: number;
  name: string;
  // The block's own value, like a number block's number or a named box's name.
  value: Plain | undefined;
  // v3 writes `["action", { "collapsed": true }]` for a stack folded to its top block.
  isCollapsed: boolean;
  x: number;
  y: number;
  // The block above or around it first, then its docks in v3's order.
  connections: (number | null)[];
};

// v3's example pages keep the project in this element, written as escaped HTML text.
const CODE_ELEMENT = /<div class="code"[^>]*>(.*?)<\/div>/s;
const HTML_ESCAPES: Record<string, string> = {
  '&quot;': '"',
  '&#39;': "'",
  '&lt;': '<',
  '&gt;': '>',
  '&amp;': '&',
};

function unescapeHtml(text: string): string {
  return text.replace(/&quot;|&#39;|&lt;|&gt;|&amp;/g, (escape) => HTML_ESCAPES[escape] ?? escape);
}

/** The project text inside a v3 `.tb` file or a v3 example page. */
export function findProjectText(fileName: string, fileText: string): string {
  if (!fileName.endsWith('.html')) return fileText;
  const code = CODE_ELEMENT.exec(fileText)?.[1];
  if (code === undefined) throw new Error(`${fileName} has no project code`);
  return unescapeHtml(code);
}

function isConnections(value: Plain | undefined): value is (number | null)[] {
  return Array.isArray(value) && value.every((item) => item === null || typeof item === 'number');
}

type NameAndValue = { name: string; value: Plain | undefined; isCollapsed: boolean };

function readNameAndValue(entry: Plain | undefined): NameAndValue | undefined {
  if (typeof entry === 'string') return { name: entry, value: undefined, isCollapsed: false };
  if (!Array.isArray(entry) || typeof entry[0] !== 'string') return undefined;
  // Newer files write `["number", { "value": 4 }]`; older Turtle Blocks files write `["number", 4]`.
  const extra = entry[1];
  if (typeof extra !== 'object' || extra === null || Array.isArray(extra)) {
    return { name: entry[0], value: extra, isCollapsed: false };
  }
  return { name: entry[0], value: extra.value, isCollapsed: extra.collapsed === true };
}

// A v3 file is outside data, so each entry is checked. Entries that aren't blocks are left out:
// some files also hold a recording of the turtle's moves, like `[401, 4, [0, "penup"]]`.
function readEntry(entry: Plain): V3Block | undefined {
  if (!Array.isArray(entry)) return undefined;
  const [id, nameEntry, x, y, connections] = entry;
  const nameAndValue = readNameAndValue(nameEntry);
  if (typeof id !== 'number' || nameAndValue === undefined || !isConnections(connections)) {
    return undefined;
  }
  return { id, ...nameAndValue, x: Number(x), y: Number(y), connections };
}

/** Reads the blocks of a v3 project file (a `.tb` file or an example page). */
export function readV3Blocks(fileName: string, fileText: string): V3Block[] {
  // A checked boundary: the file is JSON from v3, and every entry is checked below.
  const entries = JSON.parse(findProjectText(fileName, fileText)) as Plain;
  if (!Array.isArray(entries)) throw new Error(`${fileName} is not a v3 project`);
  return entries.flatMap((entry) => readEntry(entry) ?? []);
}
