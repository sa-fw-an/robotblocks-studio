/** The build-time values the app reads, set in `apps/studio/.env.local`. */
interface ImportMetaEnv {
  /** The server's address, like `http://localhost:8787`. */
  readonly VITE_RBS_SERVER?: string;
}
