/** The words of the tool's status line, whether they tell of a problem, and the plugins to turn on that would fix it. */
export type Status = { words: string; isProblem: boolean; missingPlugins?: readonly string[] };
