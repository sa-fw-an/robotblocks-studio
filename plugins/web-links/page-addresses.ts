/** The addresses a link to the app gave: where to read a number from, and where to send a result back. */
export type PageAddresses = { inputAddress?: string; returnAddress?: string };

/** The full address of `text` read from this page, when it is on one of the allowed sites; else undefined. */
export function allowedAddress(
  text: string,
  page: string,
  allowedOrigins: readonly string[],
): string | undefined {
  if (!URL.canParse(text, page)) return undefined;
  const address = new URL(text, page);
  return allowedOrigins.includes(address.origin) ? address.href : undefined;
}

// A link typed by hand may say `?InURL=`, so names are read in any case. The first value of a name counts.
function firstValue(search: string, wanted: string): string | undefined {
  for (const [name, value] of new URLSearchParams(search)) {
    if (name.toLowerCase() === wanted) return value;
  }
  return undefined;
}

/** Reads `?inurl=` and `?outurl=` from a page address, keeping only addresses on the allowed sites. */
export function readPageAddresses(page: string, allowedOrigins: readonly string[]): PageAddresses {
  const search = new URL(page).search;
  const input = firstValue(search, 'inurl');
  const back = firstValue(search, 'outurl');
  return {
    inputAddress: input === undefined ? undefined : allowedAddress(input, page, allowedOrigins),
    returnAddress: back === undefined ? undefined : allowedAddress(back, page, allowedOrigins),
  };
}
