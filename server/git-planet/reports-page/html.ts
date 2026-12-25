const CODES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Words as HTML shows them. They can never become a tag or leave their quotes. */
export function escapeHtml(words: string): string {
  return words.replace(/[&<>"']/g, (sign) => CODES[sign] ?? sign);
}
