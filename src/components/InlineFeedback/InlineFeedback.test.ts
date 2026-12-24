import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mount } from '@vue/test-utils';
import { createCommentVNode, h } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createShellI18n } from '../../shell/i18n';
import { ionIconSrc, resolveIcon } from '../../shell/icons';
import { blocks, componentCss, declaration, vars, type Vars } from '../__tests__/themeContrast';
import InlineFeedback from './InlineFeedback.vue';
import * as barrel from './index';

const HERE = dirname(fileURLToPath(import.meta.url));

type Props = InstanceType<typeof InlineFeedback>['$props'];

function mountFeedback(props: Props = {}, slots: Record<string, () => unknown> = {}, locale = 'en') {
  return mount(InlineFeedback, {
    props,
    slots: { default: () => 'Something to say', ...slots },
    global: { plugins: [createShellI18n({ locale })] },
  });
}

const iconOf = (el: Element): string | undefined => (el as HTMLElement & { icon?: string }).icon;

const DEFAULT_ICONS = {
  info: 'information-circle',
  success: 'checkmark-circle',
  warning: 'warning',
  danger: 'alert-circle',
  neutral: 'information-circle',
} as const;

describe('InlineFeedback', () => {
  it('is exported from its folder', () => {
    expect(barrel.InlineFeedback).toBe(InlineFeedback);
  });

  it('renders its root, the status box, the tone icon and the body', () => {
    const wrapper = mountFeedback();
    const root = wrapper.get('.inline-feedback');
    expect(root.element).toBe(wrapper.element);
    expect(root.attributes('data-tone')).toBe('info');
    expect(root.attributes('hidden')).toBeUndefined();
    const box = root.get(':scope > .box');
    expect(box.attributes('role')).toBe('status');
    const icon = box.get(':scope > ion-icon.icon');
    expect(icon.attributes('aria-hidden')).toBe('true');
    expect(iconOf(icon.element)).toBe(ionIconSrc('information-circle'));
    expect(box.get('.content > .row > .text > .body').text()).toBe('Something to say');
  });

  it.each(Object.entries(DEFAULT_ICONS))('tone %s paints its colour and its default icon', (tone, icon) => {
    const root = mountFeedback({ tone: tone as Props['tone'] }).get('.inline-feedback');
    expect(root.attributes('data-tone')).toBe(tone);
    expect(iconOf(root.get('ion-icon.icon').element)).toBe(ionIconSrc(icon));
  });

  it('every default icon is baked, so it paints offline (no network for icons under the CSP)', () => {
    for (const name of [...Object.values(DEFAULT_ICONS), 'close']) expect(resolveIcon(name), name).toBeDefined();
  });

  it('the tone icon and the close icon really paint inline, without fetching anything', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const wrapper = mount(InlineFeedback, {
      props: { tone: 'warning', dismissible: true },
      attachTo: document.body,
      global: { plugins: [createShellI18n()] },
    });
    for (const icon of wrapper.findAll('ion-icon')) {
      await vi.waitFor(() => expect(icon.element.shadowRoot?.querySelector('.icon-inner svg')).not.toBeNull());
    }
    expect(fetchSpy).not.toHaveBeenCalled();
    wrapper.unmount();
    fetchSpy.mockRestore();
  });

  it('the icon prop replaces the tone icon, from any icon set', () => {
    const wrapper = mountFeedback({ tone: 'danger', icon: 'mdi:cart' });
    expect(iconOf(wrapper.get('ion-icon.icon').element)).toBe(ionIconSrc('mdi:cart'));
  });

  it('shows the heading only when there is one', () => {
    expect(mountFeedback().find('.heading').exists()).toBe(false);
    const heading = mountFeedback({ heading: 'Could not load' }).get('.text > .heading');
    expect(heading.text()).toBe('Could not load');
  });

  it('places the actions slot to the right of the text', () => {
    const wrapper = mountFeedback({}, { actions: () => h('button', { class: 'retry' }, 'Retry') });
    const actions = wrapper.get('.row > .actions');
    expect(actions.classes()).not.toContain('empty');
    expect(actions.get('button.retry').text()).toBe('Retry');
  });

  it('collapses the actions container when nothing is slotted, also when the slot renders nothing', () => {
    expect(mountFeedback().get('.actions').classes()).toContain('empty');
    expect(mountFeedback({}, { actions: () => [] }).get('.actions').classes()).toContain('empty');
    const onlyAComment = mountFeedback({}, { actions: () => [createCommentVNode('v-if', true)] });
    expect(onlyAComment.get('.actions').classes()).toContain('empty');
  });

  it('has no close button unless dismissible', () => {
    expect(mountFeedback().find('button.close').exists()).toBe(false);
  });

  it('the close button is labelled in the user language and has the close icon', () => {
    const close = mountFeedback({ dismissible: true }).get('.box > button.close');
    // Inside a <form>, a button of the default type would submit it.
    expect(close.attributes('type')).toBe('button');
    expect(close.attributes('aria-label')).toBe('Dismiss');
    const icon = close.get('ion-icon');
    expect(icon.attributes('aria-hidden')).toBe('true');
    expect(iconOf(icon.element)).toBe(ionIconSrc('close'));
    expect(mountFeedback({ dismissible: true }, {}, 'es').get('button.close').attributes('aria-label')).toBe('Cerrar');
  });

  it('closing hides the banner by itself and tells the parent (dismiss + update:hidden)', async () => {
    const wrapper = mountFeedback({ dismissible: true });
    await wrapper.get('button.close').trigger('click');
    expect(wrapper.get('.inline-feedback').attributes('hidden')).toBeDefined();
    expect(wrapper.emitted('dismiss')).toHaveLength(1);
    expect(wrapper.emitted('update:hidden')).toEqual([[true]]);
  });

  it('v-model:hidden: the parent hides it, and can show it again after a close', async () => {
    const wrapper = mountFeedback({
      dismissible: true,
      hidden: true,
      'onUpdate:hidden': (value: boolean) => wrapper.setProps({ hidden: value }),
    });
    expect(wrapper.get('.inline-feedback').attributes('hidden')).toBeDefined();
    await wrapper.setProps({ hidden: false });
    expect(wrapper.get('.inline-feedback').attributes('hidden')).toBeUndefined();
    await wrapper.get('button.close').trigger('click');
    expect(wrapper.props('hidden')).toBe(true);
    await wrapper.setProps({ hidden: false });
    expect(wrapper.get('.inline-feedback').attributes('hidden')).toBeUndefined();
  });

  it('passes attributes such as data-testid to its root', () => {
    const wrapper = mount(InlineFeedback, {
      attrs: { 'data-testid': 'demo-items-error' },
      global: { plugins: [createShellI18n()] },
    });
    expect(wrapper.get('[data-testid="demo-items-error"]').element).toBe(wrapper.element);
  });

  it('a role given by the page replaces the status role of the box, so the banner has a single role', () => {
    const wrapper = mount(InlineFeedback, {
      attrs: { role: 'alert' },
      slots: { default: () => 'Card declined' },
      global: { plugins: [createShellI18n()] },
    });
    expect(wrapper.get('.box').attributes('role')).toBe('alert');
    expect(wrapper.get('.inline-feedback').attributes('role')).toBeUndefined();
    expect(wrapper.findAll('[role]')).toHaveLength(1);
  });

  it('without a role from the page, only the box is a status region', () => {
    const wrapper = mountFeedback();
    expect(wrapper.get('.inline-feedback').attributes('role')).toBeUndefined();
    expect(wrapper.findAll('[role]').map((node) => node.attributes('role'))).toEqual(['status']);
  });
});

describe('InlineFeedback styles', () => {
  const source = readFileSync(join(HERE, 'InlineFeedback.vue'), 'utf8');
  const style = /<style scoped>([\s\S]*?)<\/style>/.exec(source)?.[1] ?? '';
  const theme = readFileSync(join(HERE, '../../shell/theme/variables.css'), 'utf8');
  const values = (name: string): string[] =>
    [...theme.matchAll(new RegExp(`${name}:\\s*([^;]+);`, 'g'))].map((m) => m[1].trim());
  const css = componentCss(join(HERE, 'InlineFeedback.vue'));
  const toneVars = (tone: string): Vars => ({
    ...vars(css, '.inline-feedback'),
    ...vars(css, `.inline-feedback[data-tone='${tone}']`),
  });

  it('are scoped and read our --ep-* tokens, never --ok-* ones', () => {
    expect(style).toContain('.inline-feedback');
    expect(style).not.toMatch(/--ok-/);
  });

  it('reads the theme value of the --ep-* tokens the shell defines and falls back for the rest', () => {
    const tokens = new Set([...style.matchAll(/var\((--ep-[a-z0-9-]+)/g)].map((m) => m[1]));
    for (const token of tokens) {
      if (!values(token).length) expect(style, `${token} has no theme value: it needs its fallback`).toContain(`var(${token},`);
    }
  });

  it('round the box with the 12px radius token of the theme', () => {
    expect(values('--ep-radius-md')).toEqual(['12px']);
    expect(vars(css, '.inline-feedback')['--border-radius']).toBe('var(--ep-radius-md, 12px)');
    expect(declaration(css, '.box', 'border-radius')).toBe('var(--border-radius)');
  });

  it('draw no accent border and no glass: the tone shows in a soft tint of the theme', () => {
    expect(css).not.toMatch(/border-(?:inline-start|left)\s*:/);
    expect(css).not.toContain('--accent-width');
    expect(css).not.toContain('backdrop-filter');
    expect(declaration(css, '.box', 'background')).toBe(
      'color-mix(in srgb, var(--tone-tint) var(--background-opacity), transparent)',
    );
  });

  it('every tone reads the tint and text pair of the theme, and its icon takes the text colour', () => {
    const pairs = { info: 'primary', success: 'success', warning: 'warning', danger: 'danger' } as const;
    for (const [tone, colour] of Object.entries(pairs)) {
      const own = toneVars(tone);
      expect(own['--tone-tint'], tone).toMatch(new RegExp(`^var\\(--ep-${colour}-tint, #[0-9a-f]{6}\\)$`, 'i'));
      expect(own['--tone-text'], tone).toMatch(new RegExp(`^var\\(--ep-${colour}-text, #[0-9a-f]{6}\\)$`, 'i'));
    }
    // Neutral has no pair in the theme: a grey of its step ramp, with the secondary text of the notice.
    expect(toneVars('neutral')['--tone-tint']).toMatch(/^var\(--ion-color-step-\d+, #[0-9a-f]{6}\)$/i);
    expect(toneVars('neutral')['--tone-text']).toBe('var(--color-secondary)');
    expect(toneVars('info')['--color-secondary']).toMatch(/^color-mix\(in srgb, var\(--ep-text-muted, #[0-9a-f]{6}\) \d+%, var\(--color\)\)$/i);
    expect(declaration(css, '.icon', 'color')).toBe('var(--tone-text)');
  });

  it('set the heading in weight 600 and the body under a heading in the secondary colour', () => {
    expect(declaration(css, '.heading', 'font-weight')).toBe('600');
    expect(declaration(css, '.heading + .body', 'color')).toBe('var(--color-secondary)');
  });

  it('paint the slotted action buttons as text in the tone colour, with a 48px touch area', () => {
    const action = blocks(css, '.actions :slotted(ion-button)').join(';');
    expect(action).toMatch(/--background:\s*transparent/);
    expect(action).toMatch(/--border-width:\s*0/);
    expect(action).toMatch(/--box-shadow:\s*none/);
    expect(action).toMatch(/--color:\s*var\(--tone-text\)/);
    expect(action).toMatch(/min-height:\s*var\(--ep-touch-min, 48px\)/);
  });

  it('keep a discreet close button with a 48px touch area', () => {
    expect(declaration(css, '.close', 'width')).toBe('var(--ep-touch-min, 48px)');
    expect(declaration(css, '.close', 'height')).toBe('var(--ep-touch-min, 48px)');
    expect(declaration(css, '.close', 'color')).toBe('var(--color-secondary)');
  });

  // Beside the assistant docked on a tablet, the window is wide and the notice narrow: an action beside the text left it
  // a column so thin that «documentación» broke at a letter.
  it('drop the actions below the text when the notice itself is narrow (40 rem and less), whatever the window', () => {
    expect(declaration(css, '.inline-feedback', 'container')).toBe('inline-feedback / inline-size');
    const narrow = /@container inline-feedback \(max-width: 40rem\) \{([\s\S]*?)\n\}/.exec(css)?.[1] ?? '';
    expect(declaration(narrow, '.row', 'flex-direction')).toBe('column');
    expect(css).not.toContain('@media (max-width: 640px)');
  });
});

describe('InlineFeedback that answers a press', () => {
  const scrolled = vi.fn();
  const answering = (props: Props = {}, text = 'Refused.') => {
    vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (this: Element, how) {
      scrolled(this.className, how);
    });
    return mount({ props: ['text'], render(this: { text: string }) { return h(InlineFeedback, props, () => this.text); } }, {
      props: { text },
      global: { plugins: [createShellI18n()] },
    });
  };
  afterEach(() => {
    vi.restoreAllMocks();
    scrolled.mockReset();
  });

  it('comes into view when it comes up, moving no more than it needs', () => {
    answering({ answers: true });
    expect(scrolled.mock.calls).toEqual([['inline-feedback', { block: 'nearest' }]]);
  });

  it('does it again when it says something else, and not when it is painted again with the same words', async () => {
    const wrapper = answering({ answers: true });
    await wrapper.setProps({ text: 'Another reason.' });
    expect(scrolled).toHaveBeenCalledTimes(2);
    wrapper.vm.$forceUpdate();
    await wrapper.vm.$nextTick();
    expect(scrolled).toHaveBeenCalledTimes(2);
  });

  it('any other notice stays where it is painted', async () => {
    const wrapper = answering();
    await wrapper.setProps({ text: 'Another reason.' });
    expect(scrolled).not.toHaveBeenCalled();
  });
});
