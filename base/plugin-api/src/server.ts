/** Where the shared server is. Some plugins call it, like for sharing projects; they switch off without one. */
export type ServerApi = {
  /** The server's address, like `http://localhost:8787`, with no slash at the end. Null when none is set. */
  address(): string | null;
};
