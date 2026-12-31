// Control signs, which can come with pasted text, and the two values that are no sign at all.
const NOT_IN_XML = /[^\t\n\r\u{20}-\u{FFFD}\u{10000}-\u{10FFFF}]/gu;

/** Text without the signs an XML file, like an SVG, may not hold even when escaped: one of them and it won't open. */
export function onlyXmlSigns(text: string): string {
  return text.replace(NOT_IN_XML, '');
}
