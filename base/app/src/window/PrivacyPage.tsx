import '../editor/guide.css';
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import type { Kernel } from '@rbs/kernel';
import { Icon } from '@rbs/plugin-api';
import type { PluginInfo } from '@rbs/plugin-api';
import type { FindText } from '../find-text';

/** What the Privacy page is made from: the plugins that are on, and every plugin the app knows. */
export type PrivacyParts = Pick<Kernel, 'plugins'> & {
  registry: Pick<Kernel['registry'], 'privacy'>;
  // The plugins whose server feature isn't offered, by name.
  hiddenPlugins: ReadonlySet<string>;
  catalog: readonly PluginInfo[];
};

type PartProps = { title: string; text: string };

function Part({ title, text }: PartProps): ReactNode {
  return (
    <section>
      <h4>{title}</h4>
      {text.split('\n').map((line) => (
        <p key={line}>{line}</p>
      ))}
    </section>
  );
}

// The app itself first, then the server when it offers anything, then each plugin's own words.
function listParts(findText: FindText, parts: PrivacyParts): PartProps[] {
  const { plugins, registry, hiddenPlugins, catalog } = parts;
  const hasServer = catalog.some(
    ({ name, serverFeature }) => serverFeature !== undefined && !hiddenPlugins.has(name),
  );
  const ofBase = (hasServer ? ['here', 'server'] : ['here']).map((part) => ({
    title: findText(`window.privacy.${part}.title`),
    text: findText(`window.privacy.${part}.text`),
  }));
  const ofPlugins = plugins.flatMap(({ info }) => {
    const words = registry.privacy.get(info.name);
    if (words === undefined || hiddenPlugins.has(info.name)) return [];
    return [{ title: findText(info.title), text: findText(words) }];
  });
  return [...ofBase, ...ofPlugins];
}

type PrivacyPageProps = { findText: FindText; parts: PrivacyParts; back: () => void };

/** About ▸ Privacy: what happens to people's data, in plain words. It looks like a page of the Guide. */
export function PrivacyPage({ findText, parts, back }: PrivacyPageProps): ReactNode {
  const title = useRef<HTMLHeadingElement>(null);
  // A screen reader starts to read at the page's title.
  useEffect(() => {
    title.current?.focus();
    title.current?.closest('.rbs-dialog-body')?.scrollTo({ top: 0 });
  }, []);
  return (
    <article className="rbs-guide-page">
      <button type="button" className="rbs-guide-back" onClick={back}>
        <Icon name="previous" />
        {findText('window.help.about')}
      </button>
      <h3 ref={title} tabIndex={-1}>
        {findText('window.privacy.title')}
      </h3>
      <p className="rbs-guide-about">{findText('window.privacy.about')}</p>
      {listParts(findText, parts).map((part) => (
        <Part key={part.title} {...part} />
      ))}
    </article>
  );
}
