import { definePlugin } from '@rbs/plugin-api';
import { CodeView } from './tools/code-view';
import { countProjectChange } from './tools/use-code-lines';
import { makeCodeService } from './code-service';
import { codeShapesOf } from './code-shapes';
import { joinCode, writeCode } from './write-code';

// Wide enough for a few levels of indented code; long lines scroll inside the window.
const MIN_WIDTH = 420;
const MIN_HEIGHT = 320;

export default definePlugin({
  tools: [
    {
      name: 'code',
      title: 'code.title',
      icon: 'code',
      description: 'code.toolLine',
      group: 'tools.bring',
      color: 'logic.flow',
      view: CodeView,
      minWidth: MIN_WIDTH,
      minHeight: MIN_HEIGHT,
    },
  ],
  exporters: [
    {
      name: 'js',
      label: 'code.exportLabel',
      extension: 'js',
      mimeType: 'text/javascript',
      // The same code the Code tool shows, so the file and the tool always agree.
      run(project, ctx) {
        if (project.stacks.length === 0) {
          ctx.api.notify('nothingToSave', { kind: 'warning' });
          return Promise.resolve(undefined);
        }
        const shapes = codeShapesOf(ctx.api.blocks);
        return Promise.resolve(joinCode(writeCode(project, shapes, ctx.api.text.find('cantShow'))));
      },
    },
  ],
  start(api) {
    api.services.provide('code', makeCodeService(api));
    api.messages.on('program.changed', countProjectChange);
    api.messages.on('program.opened', countProjectChange);
  },
});
