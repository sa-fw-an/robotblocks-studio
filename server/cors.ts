/** The headers that let an allowed app page read the server's answers. Other pages get none, so the browser blocks them. */
export function corsHeaders(
  origin: string | undefined,
  allowedOrigins: readonly string[],
): Record<string, string> {
  // Caches must keep one answer per page, since the headers change with the page.
  const headers: Record<string, string> = { vary: 'origin' };
  if (origin === undefined || !allowedOrigins.includes(origin)) return headers;
  return {
    ...headers,
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'GET, POST, PUT, OPTIONS',
    // Planet's session token comes in `authorization`.
    'access-control-allow-headers': 'authorization, content-type',
  };
}

const READ_ONLY_METHODS = ['GET', 'HEAD'];

/** The parts of a request that say whether another page could have sent it without the person knowing. */
type CallerParts = { method: string; contentType: string | undefined; origin: string | undefined };

// A page can't send JSON to another site without the browser asking first, so other pages can't send these unseen.
/** True when a call that changes things may run: it sends JSON, from an allowed page or from no page at all, like curl. */
export function mayChange(caller: CallerParts, allowedOrigins: readonly string[]): boolean {
  if (READ_ONLY_METHODS.includes(caller.method)) return true;
  const type = (caller.contentType ?? '').split(';')[0]?.trim().toLowerCase();
  if (type !== 'application/json') return false;
  return caller.origin === undefined || allowedOrigins.includes(caller.origin);
}
