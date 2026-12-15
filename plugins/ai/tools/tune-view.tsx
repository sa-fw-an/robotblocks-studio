import { useState } from 'react';
import type { ReactNode } from 'react';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import './ai.css';
import { askTune } from '../ask-tune';
import type { TuneMessage } from '../ask-tune';
import { addTune } from '../tune-song';
import { ChatWindow } from './chat-window';
import { MadeCard } from './made-card';
import { useAiCheck } from './use-ai-check';
import { useChat } from './use-chat';

type TuneCardProps = { api: PluginApi; abc: string; onAdded: (said: string) => void };

// Under a tune: Put it in my project adds it as blocks, and Show the ABC shows it as text.
function TuneCard({ api, abc, onAdded }: TuneCardProps): ReactNode {
  return (
    <MadeCard
      text={abc}
      textLabel={api.text.find('tune.abc')}
      putWords={api.text.find('chat.put')}
      showWords={api.text.find('tune.showAbc')}
      onPut={() => {
        onAdded(addTune(api, abc));
      }}
    />
  );
}

/** The AI Tune Maker: a chat that makes a tune in ABC notation from each wish, like "slower", to add as blocks. */
export function TuneView({ api }: ToolProps): ReactNode {
  const check = useAiCheck(api);
  const chat = useChat<TuneMessage>();
  // What adding a tune said, until the next message is sent.
  const [said, setSaid] = useState<string>();
  const find = (key: string) => api.text.find(key);
  return (
    <ChatWindow
      api={api}
      check={check}
      chat={chat}
      words={{
        log: find('tune.log'),
        intro: find('tune.intro'),
        input: find('tune.wish'),
        example: find('tune.example'),
      }}
      speakers={{ learner: find('chat.you'), ai: find('chat.ai') }}
      said={said}
      renderMade={(message) =>
        message.abc === undefined ? null : (
          <TuneCard api={api} abc={message.abc} onAdded={setSaid} />
        )
      }
      onSend={(text) => {
        setSaid(undefined);
        chat.send({ role: 'learner', text }, (sent) => askTune(api, sent));
      }}
    />
  );
}
