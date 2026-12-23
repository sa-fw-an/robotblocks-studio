import type { Project } from '../src/index';

/** A project with nothing in it. A test spreads it and adds the parts it needs. */
export const EMPTY_PROJECT: Project = {
  format: 1,
  id: 'p1',
  title: '',
  created: '',
  modified: '',
  app: '0.1.0',
  plugins: [],
  settings: {},
  pluginData: {},
  assets: [],
  stacks: [],
  blocks: {},
};
