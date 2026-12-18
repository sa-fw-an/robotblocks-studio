// Read once when the server starts. Node reads server/.env into process.env before that.
/** The GitHub App and organisation Planet works with, from `server/.env`. */
export const config = {
  appId: process.env.GITHUB_APP_ID ?? '',
  org: process.env.ORG_NAME ?? '',
  privateKeyPath: process.env.GITHUB_APP_PRIVATE_KEY_PATH || 'private-key.pem',
  installationId: process.env.GITHUB_INSTALLATION_ID ?? '',
};
