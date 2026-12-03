import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, type MaybeRefOrGetter, ref } from 'vue';

import { asked, assistantWith, done, hub } from './__tests__/assistant-state';
import { PROPOSE, proposeTool } from './__tests__/page-tools';
import { type AssistantPageTool, offeredPageTools, pageToolSpecs } from './pageTools';
import { useAssistantPageTools } from './useAssistantPageTools';

// Ionic fires its view hooks only inside IonRouterOutlet; here they are captured and fired by hand.
const ionic = vi.hoisted(() => ({ leave: [] as Array<() => void>, enter: [] as Array<() => void> }));
vi.mock('@ionic/vue', () => ({
  onIonViewDidLeave: (hook: () => void) => void ionic.leave.push(hook),
  onIonViewWillEnter: (hook: () => void) => void ionic.enter.push(hook),
}));
const fire = (hooks: Array<() => void>) => hooks.forEach((hook) => hook());

beforeEach(() => {
  ionic.leave.length = 0;
  ionic.enter.length = 0;
});

function mountPage(tools: MaybeRefOrGetter<readonly AssistantPageTool[]>) {
  return mount(
    defineComponent({
      setup() {
        useAssistantPageTools(tools);
        return () => h('div');
      },
    }),
  );
}

const offered = () => pageToolSpecs(offeredPageTools()).map((tool) => tool.name);

describe('useAssistantPageTools', () => {
  it('offers the tools while the page is mounted', () => {
    const page = mountPage([proposeTool()]);
    expect(offered()).toEqual(['sheet_propose']);
    page.unmount();
    expect(offered()).toEqual([]);
  });

  it('a page left under another offers nothing until the person comes back to it', () => {
    const page = mountPage([proposeTool()]);
    fire(ionic.leave);
    expect(offered()).toEqual([]);
    fire(ionic.enter);
    expect(offered()).toEqual(['sheet_propose']);
    page.unmount();
    expect(offered()).toEqual([]);
  });

  it('offers what the page offers now', () => {
    const editable = ref(true);
    const page = mountPage(() => (editable.value ? [proposeTool()] : []));
    editable.value = false;
    expect(offered()).toEqual([]);
    editable.value = true;
    expect(offered()).toEqual(['sheet_propose']);
    page.unmount();
  });

  it('what the model asks for is done on the page, and a page that is gone leaves the turn as ever', async () => {
    const run = vi.fn<AssistantPageTool['run']>(() => 'Proposed.');
    const page = mountPage([proposeTool(run)]);
    const { post, bodies } = hub([done({ append: [asked(PROPOSE)], pending: [PROPOSE] })], [done()], [done()]);
    const assistant = assistantWith(post);
    await assistant.ask('añade 4 h');
    expect(run).toHaveBeenCalledTimes(1);
    page.unmount();
    await assistant.ask('gracias');
    expect(bodies.map((body) => 'page_tools' in body)).toEqual([true, true, false]);
  });
});
