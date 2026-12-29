import { IonSegment, IonSegmentButton } from '@ionic/vue';
import { describe, expect, it } from 'vitest';

import HubIcon from '../../shell/HubIcon.vue';
import { said } from '../Inbox/__tests__/harness';
import { mountAssistant } from './__tests__/mount-assistant';
import AssistantModeSwitch from './AssistantModeSwitch.vue';
import type { AssistantMode } from './history';

type Mounted = Awaited<ReturnType<typeof mountAssistant>>;

const mountSwitch = (mode: AssistantMode = 'server', locale: 'en' | 'es' = 'es') =>
  mountAssistant(AssistantModeSwitch, { props: { mode }, locale });

const segment = (m: Mounted) => m.wrapper.getComponent(IonSegment);
const options = (m: Mounted) => m.wrapper.findAllComponents(IonSegmentButton);
const pick = (m: Mounted, value: unknown) =>
  segment(m).element.dispatchEvent(new CustomEvent('ionChange', { detail: { value } }));

describe('AssistantModeSwitch', () => {
  it.each([
    ['es', 'Cómo trabaja el asistente', ['Servidor', 'API']],
    ['en', 'How the assistant works', ['Server', 'API']],
  ] as const)('offers the two modes in words, under the name of the group (%s)', async (locale, name, words) => {
    const m = await mountSwitch('server', locale);
    expect(segment(m).attributes('aria-label')).toBe(name);
    expect(options(m).map(said)).toEqual(words);
  });

  it('gives each mode its icon beside its word: the sparkles of the server, the robot of the API', async () => {
    const m = await mountSwitch();
    expect(options(m).map((option) => option.getComponent(HubIcon).props('name'))).toEqual(['ion:sparkles-outline', 'lucide:bot']);
    expect(options(m).map((option) => option.props('layout'))).toEqual(['icon-start', 'icon-start']);
  });

  it('marks the mode it is given, and follows it when it changes', async () => {
    const m = await mountSwitch('browser');
    expect(segment(m).props('value')).toBe('browser');
    await m.wrapper.setProps({ mode: 'server' });
    expect(segment(m).props('value')).toBe('server');
  });

  it('says the mode picked', async () => {
    const m = await mountSwitch();
    expect(options(m).map((option) => option.props('value'))).toEqual(['server', 'browser']);
    pick(m, 'browser');
    expect(m.wrapper.emitted('choose')).toEqual([['browser']]);
  });

  it('says nothing for a value that is no mode', async () => {
    const m = await mountSwitch();
    pick(m, undefined);
    expect(m.wrapper.emitted('choose')).toBeUndefined();
  });
});
