/** The app's icon: the one the page gives the browser tab, so the base never needs to know the app's own files. */
export function findAppIcon(): string | undefined {
  return document.querySelector<HTMLLinkElement>('link[rel="icon"]')?.href;
}
