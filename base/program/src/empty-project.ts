import type { Project } from '@rbs/plugin-api';

export const SAVE_FORMAT = 1; // 05 §7.3

export type NewProjectDetails = {
  id: string;
  title: string;
  // ISO date text in UTC, like `2026-09-30T10:00:00Z` (05 §3.3).
  now: string;
  appVersion: string;
};

export function makeEmptyProject(details: NewProjectDetails): Project {
  return {
    format: SAVE_FORMAT,
    id: details.id,
    title: details.title,
    created: details.now,
    modified: details.now,
    app: details.appVersion,
    plugins: [],
    settings: {},
    pluginData: {},
    assets: [],
    stacks: [],
    blocks: {},
  };
}
