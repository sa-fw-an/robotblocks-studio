/** The build-time values the app reads, set in `apps/studio/.env.local`. */
interface ImportMetaEnv {
  /** The shared server's address, used when Settings has none, like `http://localhost:8787`. */
  readonly VITE_RBS_SERVER?: string;
}
