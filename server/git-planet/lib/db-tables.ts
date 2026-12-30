/** Planet's tables. `projects` lists every project repo; only rows with `visible = 1` are shown to others. */
export const PROJECT_TABLES = `
  CREATE TABLE IF NOT EXISTS projects (
    repoName       TEXT PRIMARY KEY,
    projectName    TEXT NOT NULL DEFAULT '',
    description    TEXT NOT NULL DEFAULT '',
    theme          TEXT NOT NULL DEFAULT '',
    creatorName    TEXT NOT NULL DEFAULT '',
    searchKeywords TEXT NOT NULL DEFAULT '',
    likes          INTEGER NOT NULL DEFAULT 0,
    downloads      INTEGER NOT NULL DEFAULT 0,
    hasThumbnail   INTEGER NOT NULL DEFAULT 0,
    visible        INTEGER NOT NULL DEFAULT 1,
    createdAt      TEXT NOT NULL DEFAULT (datetime('now')),
    updatedAt      TEXT NOT NULL DEFAULT (datetime('now')),
    hashedKey      TEXT NOT NULL DEFAULT ''
  );

  CREATE INDEX IF NOT EXISTS idx_projects_visible_created_at ON projects(visible, createdAt DESC);
  CREATE INDEX IF NOT EXISTS idx_projects_visible_likes ON projects(visible, likes DESC);
  CREATE INDEX IF NOT EXISTS idx_projects_visible_downloads ON projects(visible, downloads DESC);
  CREATE INDEX IF NOT EXISTS idx_projects_visible_name ON projects(visible, projectName);

  CREATE TABLE IF NOT EXISTS project_likes (
    repoName  TEXT NOT NULL,
    userId    TEXT NOT NULL,
    createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (repoName, userId),
    FOREIGN KEY (repoName) REFERENCES projects(repoName) ON DELETE CASCADE
  );
`;

// Kept apart from `projects`, so a database from before accounts gets them the next time it is opened.
/** Who has an account, where they are signed in, and which projects are theirs. */
export const ACCOUNT_TABLES = `
  CREATE TABLE IF NOT EXISTS accounts (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    username     TEXT NOT NULL UNIQUE,
    passwordHash TEXT NOT NULL,
    recoveryHash TEXT NOT NULL,
    createdAt    TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS account_sessions (
    tokenHash TEXT PRIMARY KEY,
    accountId INTEGER NOT NULL,
    expiresAt INTEGER NOT NULL,
    FOREIGN KEY (accountId) REFERENCES accounts(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_sessions_account ON account_sessions(accountId);

  CREATE TABLE IF NOT EXISTS project_owners (
    repoName    TEXT PRIMARY KEY,
    accountId   INTEGER NOT NULL,
    remixedFrom TEXT NOT NULL DEFAULT '',
    FOREIGN KEY (repoName) REFERENCES projects(repoName) ON DELETE CASCADE,
    FOREIGN KEY (accountId) REFERENCES accounts(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_owners_account ON project_owners(accountId);
`;

// Links and remixes know a project by its name, so another maker must never get a deleted one's. Only its hash is kept.
/** The names of deleted projects. */
export const DELETED_NAMES_TABLE = `
  CREATE TABLE IF NOT EXISTS deleted_names (
    nameHash TEXT PRIMARY KEY
  );
`;

// Counted when an offer comes or goes, so listing projects never has to read each repo's offers.
/** How many open offers each project has. */
export const OPEN_OFFERS_TABLE = `
  CREATE TABLE IF NOT EXISTS open_offers (
    repoName TEXT PRIMARY KEY,
    offers   INTEGER NOT NULL,
    FOREIGN KEY (repoName) REFERENCES projects(repoName) ON DELETE CASCADE
  );
`;

// The app gives each save an id of its own, so one sent again after a lost answer is not saved twice.
/** The answers to saves already made, by whose save it was and its id. */
export const SENT_SAVES_TABLE = `
  CREATE TABLE IF NOT EXISTS sent_saves (
    sendKey   TEXT PRIMARY KEY,
    answer    TEXT NOT NULL,
    createdAt TEXT NOT NULL DEFAULT (datetime('now'))
  );
`;

// Kept apart from `projects`, so a database from before gets it the next time it is opened.
/** The projects whoever runs the server hid. `wasShown` says whether to show one again when that is taken back. */
export const HIDDEN_PROJECTS_TABLE = `
  CREATE TABLE IF NOT EXISTS hidden_projects (
    repoName TEXT PRIMARY KEY,
    wasShown INTEGER NOT NULL,
    FOREIGN KEY (repoName) REFERENCES projects(repoName) ON DELETE CASCADE
  );
`;

// A playlist's id is a secret kind of name: too random to guess, as anyone who knows it can see the playlist.
/** People's playlists, the projects in each in order by `place`, and what others reported about them. */
export const PLAYLIST_TABLES = `
  CREATE TABLE IF NOT EXISTS playlists (
    id           TEXT PRIMARY KEY,
    accountId    INTEGER NOT NULL,
    name         TEXT NOT NULL,
    description  TEXT NOT NULL,
    isHiddenHere INTEGER NOT NULL DEFAULT 0,
    updatedAt    TEXT NOT NULL,
    FOREIGN KEY (accountId) REFERENCES accounts(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_playlists_account ON playlists(accountId);

  CREATE TABLE IF NOT EXISTS playlist_projects (
    playlistId TEXT NOT NULL,
    repoName   TEXT NOT NULL,
    place      INTEGER NOT NULL,
    PRIMARY KEY (playlistId, repoName),
    FOREIGN KEY (playlistId) REFERENCES playlists(id) ON DELETE CASCADE,
    FOREIGN KEY (repoName) REFERENCES projects(repoName) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_playlist_projects_repo ON playlist_projects(repoName);

  CREATE TABLE IF NOT EXISTS playlist_reports (
    number     INTEGER PRIMARY KEY AUTOINCREMENT,
    playlistId TEXT NOT NULL,
    reason     TEXT NOT NULL,
    sentBy     TEXT NOT NULL,
    sentAt     TEXT NOT NULL,
    UNIQUE (playlistId, sentBy),
    FOREIGN KEY (playlistId) REFERENCES playlists(id) ON DELETE CASCADE
  );
`;

// Three triggers keep the index in step with `projects`. A project with no tags has the theme `default`, no word to find.
/** The full-text search index over the projects' names, descriptions, makers and tags (SQLite's FTS5). */
export const SEARCH_INDEX = `
  CREATE VIRTUAL TABLE IF NOT EXISTS projects_fts USING fts5(
    repoName, projectName, description, creatorName, searchKeywords, theme,
    content = 'projects', content_rowid = 'rowid'
  );

  CREATE TRIGGER IF NOT EXISTS projects_ai AFTER INSERT ON projects BEGIN
    INSERT INTO projects_fts (rowid, repoName, projectName, description, creatorName, searchKeywords, theme)
    VALUES (new.rowid, new.repoName, new.projectName, new.description, new.creatorName, new.searchKeywords, NULLIF(new.theme, 'default'));
  END;

  CREATE TRIGGER IF NOT EXISTS projects_ad AFTER DELETE ON projects BEGIN
    INSERT INTO projects_fts (projects_fts, rowid, repoName, projectName, description, creatorName, searchKeywords, theme)
    VALUES ('delete', old.rowid, old.repoName, old.projectName, old.description, old.creatorName, old.searchKeywords, NULLIF(old.theme, 'default'));
  END;

  CREATE TRIGGER IF NOT EXISTS projects_au AFTER UPDATE ON projects BEGIN
    INSERT INTO projects_fts (projects_fts, rowid, repoName, projectName, description, creatorName, searchKeywords, theme)
    VALUES ('delete', old.rowid, old.repoName, old.projectName, old.description, old.creatorName, old.searchKeywords, NULLIF(old.theme, 'default'));
    INSERT INTO projects_fts (rowid, repoName, projectName, description, creatorName, searchKeywords, theme)
    VALUES (new.rowid, new.repoName, new.projectName, new.description, new.creatorName, new.searchKeywords, NULLIF(new.theme, 'default'));
  END;
`;

/** Takes the search index away, so that SEARCH_INDEX and FILL_SEARCH_INDEX make it anew. No project is touched. */
export const DROP_SEARCH_INDEX = `
  DROP TRIGGER projects_ai;
  DROP TRIGGER projects_ad;
  DROP TRIGGER projects_au;
  DROP TABLE projects_fts;
`;

/** Puts every project in an empty search index. */
export const FILL_SEARCH_INDEX = `
  INSERT INTO projects_fts (rowid, repoName, projectName, description, creatorName, searchKeywords, theme)
  SELECT rowid, repoName, projectName, description, creatorName, searchKeywords, NULLIF(theme, 'default') FROM projects;
`;
