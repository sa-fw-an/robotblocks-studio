import type { TemplateDefinition } from '@rbs/plugin-api';

/** Logic's templates, copied from v3's palette macros (`makeMacro` in mbv3/js/blocks/FlowBlocks.js) (04 §11.2). */
export const LOGIC_TEMPLATES: TemplateDefinition[] = [
  // v3 shows switch with one case and a default inside.
  {
    name: 'switch',
    palette: 'flow',
    block: {
      name: 'logic.switch',
      inside: { do: [{ name: 'logic.case' }, { name: 'logic.default' }] },
    },
    insteadOf: 'logic.switch',
  },
];
