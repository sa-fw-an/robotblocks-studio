import type { RunParts } from '@rbs/engine';
import type { Kernel } from '@rbs/kernel';
import type { Program, ProgramSetup } from '@rbs/program';

/** What the Program needs from the Kernel's plugins. */
export function makeProgramSetup(kernel: Kernel): ProgramSetup {
  return {
    plugins: kernel.plugins.map(({ info, contents }) => ({
      name: info.name,
      version: info.version,
      upgrades: contents.upgrades ?? [],
      repairPlaceholders: contents.repairPlaceholders,
      adjustIncoming: contents.adjustIncoming,
      addToStep: contents.addToStep,
    })),
    findBlock: (fullName) => kernel.registry.blocks.get(fullName),
    send: (name, data) => {
      kernel.messages.send(name, data);
    },
  };
}

/** The parts a run needs from the Kernel and the Program, for live and headless runs. */
export function makeRunParts(kernel: Kernel, program: Program): RunParts {
  return {
    plugins: kernel.plugins.map(({ info, contents }) => ({
      name: info.name,
      contents,
      optionalNeeds: info.optionalNeeds,
    })),
    readProject: () => program.read(),
    apiFor: (plugin) => kernel.apiFor(plugin),
  };
}
