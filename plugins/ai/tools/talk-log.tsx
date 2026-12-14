import type { ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { AnswerText } from './answer-text';
import type { TalkMessage } from './use-reflection';

/** The talk so far, mentor and learner by turns. A screen reader hears each new message. */
export function TalkLog({ api, messages }: { api: PluginApi; messages: TalkMessage[] }): ReactNode {
  return (
    <ol className="ai-talk" role="log" aria-label={api.text.find('reflect.talk')}>
      {messages.map((message, index) => (
        <li key={index} className="ai-message" data-role={message.role}>
          <strong>{api.text.find(`reflect.${message.role}`)}</strong>
          <AnswerText text={message.text} />
        </li>
      ))}
    </ol>
  );
}
