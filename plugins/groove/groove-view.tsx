import { useId } from 'react';
import type { ReactNode } from 'react';
import {
  ToolPlayActions,
  ToolSlider,
  ToolStatusLine,
  useRedrawOnProjectChange,
} from '@rbs/plugin-api';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import type { Groove, MusicGrooveService } from '../music/services';
import './groove.css';

const AS_WRITTEN: Groove = { swing: 0, humanTouch: 0 };

type GrooveSliderProps = { api: PluginApi; service: MusicGrooveService; part: keyof Groove };

function GrooveSlider({ api, service, part }: GrooveSliderProps): ReactNode {
  const helpId = useId();
  const groove = service.read();
  const label = api.text.find(`${part}.label`);
  return (
    <div className="groove-part">
      <span className="groove-name" aria-hidden="true">
        {label}
      </span>
      <ToolSlider
        label={label}
        describedBy={helpId}
        value={groove[part]}
        onDrag={(value) => {
          service.drag({ ...groove, [part]: value });
        }}
        onSave={(value) => {
          service.save({ ...groove, [part]: value });
        }}
        onCancel={() => {
          service.cancelDrag();
        }}
      />
      <p id={helpId} className="groove-help">
        {api.text.find(`${part}.help`)}
      </p>
    </div>
  );
}

/** The Groove tool: how far the whole song swings, and how much its notes stray as a person's do. */
export function GrooveView({ api }: ToolProps): ReactNode {
  useRedrawOnProjectChange(api);
  const service = api.services.get<MusicGrooveService>('music.groove');
  const isEmpty = api.program.read().stacks.length === 0;
  const { swing, humanTouch } = service.read();
  const isAsWritten = swing === 0 && humanTouch === 0;
  const status = isAsWritten ? 'status.straight' : 'status.on';
  const reset = {
    name: 'reset',
    label: api.text.find('reset'),
    isDisabled: isAsWritten,
    act: () => {
      service.save(AS_WRITTEN);
    },
  };
  return (
    <div className="rbs-tool-recipe">
      <ToolPlayActions
        api={api}
        words={{ play: api.text.find('play'), stop: api.text.find('stop') }}
        isDisabled={isEmpty}
        others={[reset]}
      />
      <div className="rbs-tool-recipe-body">
        <GrooveSlider api={api} service={service} part="swing" />
        <GrooveSlider api={api} service={service} part="humanTouch" />
      </div>
      <ToolStatusLine words={api.text.find(isEmpty ? 'status.none' : status)} />
    </div>
  );
}
