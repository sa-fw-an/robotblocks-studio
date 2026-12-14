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
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'access-control-allow-headers': 'content-type',
  };
}
