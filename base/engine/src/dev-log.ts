// Vite fills this in when it builds the app: DEV is true only while developing.
declare global {
  interface ImportMetaEnv {
    DEV: boolean;
  }
  interface ImportMeta {
    readonly env: ImportMetaEnv;
  }
}

// The one place the base writes to the console. Only while developing: a built app stays quiet.
/** Shows an error with its trace in the browser console, so a plugin's author can find the line. */
export function logInDevelopment(what: string, error: unknown): void {
  if (!import.meta.env.DEV) return;
  console.error(what, error);
}
