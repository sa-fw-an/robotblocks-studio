import type { Project, Shape } from '@rbs/plugin-api';

/** How code goes into the project: in place of every stack, or beside them. */
export type PutWay = 'replace' | 'add';

/** A slot or a mouth of a block: its name in the project, and its label as the learner sees it. */
export type NamedPart = { name: string; label: string };

/** All about one block, for an AI model, with its words in the app's language. */
export type BlockFacts = {
  name: string;
  label: string;
  // The title of its palette, like Rhythm.
  palette: string;
  shape: Shape;
  // What starts a Start block, `event` for a plugin's own trigger; empty for other blocks.
  trigger: 'play' | 'call' | 'tool' | 'event' | '';
  slots: NamedPart[];
  mouths: NamedPart[];
  help: string;
  searchWords: string;
  // How the blocks it goes inside are written, like `playNote, defineMode`; empty when it goes anywhere.
  inside: string;
  // How it is written, like `playNote(value='1/4', {do})`; empty for a block no program can use.
  code: string;
};

/** A plugin that is on, what it is for, and its blocks. */
export type PluginFacts = {
  name: string;
  title: string;
  description: string;
  blocks: BlockFacts[];
};

/** The `code` service: the code language, for a plugin that writes programs, like the AI tools. */
export type CodeService = {
  /** Every block the code knows, as its method with its slots' names, grouped by plugin: a short guide for an AI model. */
  guide(): string;
  /** Every block of each plugin that is on, with its words and how it is written: all an AI model needs to know them. */
  listPlugins(): PluginFacts[];
  /** The open project's stacks written as code, as the Code tool shows them. */
  write(): string;
  /** The words for the code's first problem, with its line, as Make blocks says it; undefined when it reads cleanly. */
  findProblem(code: string): string | undefined;
  /** The project as it would be with the code's blocks put in this way, to try in a run before `put`; undefined when the code can't be read. */
  tryOut(code: string, way: PutWay): Project | undefined;
  /** Puts the code's blocks in the project in one edit step, in place of every stack or beside them. Gives the problem's words, or undefined once done. */
  put(code: string, way: PutWay): string | undefined;
};
