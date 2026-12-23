/** How a notification looks and how long it stays: info and success are toasts, warning and error are banners. */
export type NotificationKind = 'info' | 'success' | 'warning' | 'error';

/** A notification's kind, info when left out, the values its words name, like `{name}`, and its one action button, named by one of the plugin's text keys.
 * With `until`, a toast stays until it is closed, its button is pressed, or this signal aborts, and never counts up with another. */
export type NotifyOptions = {
  kind?: NotificationKind;
  values?: Readonly<Record<string, string>>;
  action?: { label: string; act: () => void };
  until?: AbortSignal;
};
