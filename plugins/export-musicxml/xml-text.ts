import { onlyXmlSigns } from '@rbs/plugin-api';

/** Escapes text for an XML element or attribute. */
export function xmlText(text: string): string {
  return onlyXmlSigns(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
