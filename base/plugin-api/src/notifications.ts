/** How a notification looks and how long it stays: info and success are toasts, warning and error are banners (09 §10.1). */
export type NotificationKind = 'info' | 'success' | 'warning' | 'error';

/** A notification's kind, info when left out, and its one action button, named by one of the plugin's text keys (09 §10.1). */
export type NotifyOptions = {
  kind?: NotificationKind;
  action?: { label: string; act: () => void };
};
