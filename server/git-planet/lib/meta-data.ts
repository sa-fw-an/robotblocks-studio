// Anyone can read it, so it says nothing of whose the project is: the database knows that.
/** The metaData.json each project repo keeps: its name, dates and tags. */
export function createMetaData(theme: string, projectName: string) {
  const date = new Date().toISOString();
  return {
    projectName,
    createdAt: date,
    updatedAt: date,
    theme: theme === '' ? 'default' : theme,
  };
}
