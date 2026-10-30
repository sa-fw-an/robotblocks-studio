import type { TemplateDefinition } from '@rbs/plugin-api';

/** Logic's templates: small ready-made stacks on the palette (04 §11.2). */
export const LOGIC_TEMPLATES: TemplateDefinition[] = [
  // Switch comes with one case and a default inside, so its shape is clear.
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
