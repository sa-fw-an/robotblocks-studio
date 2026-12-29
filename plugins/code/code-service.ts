import type { PluginApi } from '@rbs/plugin-api';
import { listPluginFacts } from './block-facts';
import { codeShapesOf } from './code-shapes';
import { addStacksStep, makeCodeProject, replaceStacksStep } from './code-step';
import { findCodeProblem, problemWords } from './make-blocks';
import { readCode } from './read-code';
import type { CodeService } from './services';
import { joinCode, writeCode } from './write-code';
import { writeGuide } from './write-guide';

// A block that opens a tool when clicked does nothing in a program, so the guide leaves it out.
function toolBlocks(api: PluginApi): Set<string> {
  const opensTool = api.blocks
    .list()
    .filter(({ definition }) => definition.shape === 'start' && definition.trigger === 'tool');
  return new Set(opensTool.map(({ name }) => name));
}

/** The `code` service, with the code plugin's own `api`, so its words and blocks are its own. */
export function makeCodeService(api: PluginApi): CodeService {
  return {
    guide: () => writeGuide(codeShapesOf(api.blocks), toolBlocks(api)),
    listPlugins: () => listPluginFacts(api),
    write: () =>
      joinCode(writeCode(api.program.read(), codeShapesOf(api.blocks), api.text.find('cantShow'))),
    findProblem: (code) => findCodeProblem(api, code)?.words,
    tryOut(code, way) {
      const read = readCode(code, codeShapesOf(api.blocks));
      if ('problem' in read) return undefined;
      const project = api.program.read();
      const { project: made } = makeCodeProject(project, read.stacks);
      if (way === 'replace') return made;
      const stacks = [...project.stacks, ...made.stacks];
      return { ...made, stacks, blocks: { ...project.blocks, ...made.blocks } };
    },
    put(code, way) {
      const read = readCode(code, codeShapesOf(api.blocks));
      if ('problem' in read) return problemWords(api, read.problem);
      const project = api.program.read();
      const tops = project.stacks.map((stack) => stack.top);
      const step =
        way === 'replace'
          ? replaceStacksStep(project, read.stacks, tops, 'code.steps.put')
          : addStacksStep(project, read.stacks, 'code.steps.put');
      api.program.apply(step);
      return undefined;
    },
  };
}
