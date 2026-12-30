import type { Plugin } from 'vite';

const PICTURE = 'link-preview.png';
const TITLE_TAG = '<meta property="og:title"';

/** The page with the addresses and the picture a shared link shows, which must be whole ones. Without the site's address it stays as it is. */
export function withSiteAddress(html: string, siteAddress: string | undefined): string {
  if (siteAddress === undefined || siteAddress === '' || !html.includes(TITLE_TAG)) return html;
  const site = new URL(siteAddress.endsWith('/') ? siteAddress : `${siteAddress}/`);
  const tags = [
    `<meta property="og:url" content="${site.href}" />`,
    `<meta property="og:image" content="${new URL(PICTURE, site).href}" />`,
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    '<meta property="og:image:alt" content="Blocks in the app, next to the picture they draw." />',
  ];
  return html.replace(TITLE_TAG, () => [...tags, TITLE_TAG].join('\n    '));
}

/** Puts the address the app is built for into its page. */
export function linkPreview(siteAddress: string | undefined): Plugin {
  return {
    name: 'link-preview',
    transformIndexHtml: (html) => withSiteAddress(html, siteAddress),
  };
}
