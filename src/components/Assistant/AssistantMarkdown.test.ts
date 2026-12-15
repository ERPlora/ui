import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';
import { compileStyle, parse } from 'vue/compiler-sfc';

import { mountAssistant } from './__tests__/mount-assistant';
import AssistantMarkdown from './AssistantMarkdown.vue';

function mountText(text: string) {
  return mountAssistant(AssistantMarkdown, {
    props: {
      text,
      screenExists: (path: string) => path.startsWith('/settings') || path === '/customer/customers',
      nameOf: (path: string) => (path === '/customer/customers' ? 'Clientes' : undefined),
    },
  });
}

/** The selectors of the component's own stylesheet, compiled as the build compiles them (scoped to `id`). */
function compiledSelectors(id: string): string[] {
  const filename = join(dirname(fileURLToPath(import.meta.url)), 'AssistantMarkdown.vue');
  const { descriptor } = parse(readFileSync(filename, 'utf8'));
  return descriptor.styles.flatMap((style) => {
    const { code, errors } = compileStyle({ source: style.content, filename, id, scoped: style.scoped });
    expect(errors).toEqual([]);
    return [...code.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{/g)]
      .flatMap((rule) => rule[1].split(','))
      .map((selector) => selector.trim())
      .filter((selector) => selector !== '' && !selector.startsWith('@'));
  });
}

describe('AssistantMarkdown', () => {
  it('paints bold, lists and a table in its own scrolling box', async () => {
    const { wrapper } = await mountText('**Hoy**\n\n- Uno\n- Dos\n\n| A | B |\n|---|---|\n| 1 | 2 |');
    expect(wrapper.find('strong').text()).toBe('Hoy');
    expect(wrapper.findAll('li').map((li) => li.text())).toEqual(['Uno', 'Dos']);
    expect(wrapper.find('.assistant-table table th').text()).toBe('A');
    wrapper.unmount();
  });

  it('a cell of running text in a table is marked so its long words may break; a label and the head are not', async () => {
    const { wrapper } = await mountText('| Servicio | Nota para quien lo pide |\n|---|---|\n| Decoloración | Para quien quiere un cambio radical |');
    expect(wrapper.findAll('td').map((cell) => cell.classes('assistant-cell-text'))).toEqual([false, true]);
    expect(wrapper.findAll('th.assistant-cell-text')).toHaveLength(0);
    const [label, running] = wrapper.findAll('td').map((cell) => cell.element);
    const selectors = compiledSelectors((AssistantMarkdown as { __scopeId?: string }).__scopeId ?? '');
    expect(selectors.some((selector) => running.matches(selector) && !label.matches(selector)), 'a rule of its own').toBe(true);
    wrapper.unmount();
  });

  it('never turns what the model writes into HTML', async () => {
    const { wrapper } = await mountText('<img src=x onerror=alert(1)> **ok**');
    expect(wrapper.find('img').exists()).toBe(false);
    expect(wrapper.text()).toContain('<img src=x onerror=alert(1)>');
    wrapper.unmount();
  });

  it('a link to a screen of this app leads there; a bare path is named as the menu names it', async () => {
    const { wrapper } = await mountText('Ve a [tus ajustes](/settings#business) o a /customer/customers.');
    const links = wrapper.findAll('a.assistant-link');
    expect(links.map((link) => [link.text(), link.attributes('href')])).toEqual([
      ['tus ajustes', '/settings#business'],
      ['Clientes', '/customer/customers'],
    ]);
    await links[0].trigger('click');
    expect(wrapper.emitted('go')).toEqual([['/settings#business']]);
    wrapper.unmount();
  });

  it('a screen this app does not serve is plain text, no link', async () => {
    const { wrapper } = await mountText('Mira [informes](/reports).');
    expect(wrapper.find('a').exists()).toBe(false);
    expect(wrapper.text()).toBe('Mira informes.');
    wrapper.unmount();
  });

  // «> ⚠️ …» showed as a literal line; the warning is a quoted block.
  it('paints a quote as a quote: its marks read inside it, never a literal «>»', async () => {
    const { wrapper } = await mountText('Confirma el cierre.\n\n> 📌 La sesión cerrada **no** se puede reabrir.\n>\n> - Cuenta el cajón');
    const quote = wrapper.find('blockquote.assistant-quote');
    expect(quote.exists()).toBe(true);
    expect(quote.find('strong').text()).toBe('no');
    expect(quote.findAll('p').map((p) => p.text())).toEqual(['📌 La sesión cerrada no se puede reabrir.']);
    expect(quote.findAll('li').map((li) => li.text())).toEqual(['Cuenta el cajón']);
    expect(wrapper.find('p').text()).toBe('Confirma el cierre.');
    expect(wrapper.text()).not.toContain('>');
    wrapper.unmount();
  });

  it('a quote inside a quote is nested, and a link inside one still leads to its screen', async () => {
    const { wrapper } = await mountText('> Fuera\n>> Ve a [tus ajustes](/settings).');
    expect(wrapper.findAll('blockquote blockquote').length).toBe(1);
    const link = wrapper.find('blockquote blockquote a.assistant-link');
    expect([link.text(), link.attributes('href')]).toEqual(['tus ajustes', '/settings']);
    await link.trigger('click');
    expect(wrapper.emitted('go')).toEqual([['/settings']]);
    wrapper.unmount();
  });

  // «---» between the steps and the settings showed as text, not a line.
  it('paints a rule as a line between the parts of an answer, never a literal «---»', async () => {
    const { wrapper } = await mountText('1. Abre la caja\n2. Ciérrala\n\n---\n\n**Ajustes** que afectan');
    const rule = wrapper.find('hr.assistant-rule');
    expect(rule.exists()).toBe(true);
    expect(rule.element.previousElementSibling?.tagName).toBe('OL');
    expect(rule.element.nextElementSibling?.tagName).toBe('P');
    expect(wrapper.text()).not.toContain('---');
    wrapper.unmount();
  });

  it('a tag inside a quote is text, never HTML', async () => {
    const { wrapper } = await mountText('> <img src=x onerror=alert(1)>');
    expect(wrapper.find('img').exists()).toBe(false);
    expect(wrapper.find('blockquote').text()).toBe('<img src=x onerror=alert(1)>');
    wrapper.unmount();
  });

  it('on a phone narrower than 375 px its cells keep 4px each side: with 6px a table as wide as a real one ran past the bubble', () => {
    const { descriptor } = parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'AssistantMarkdown.vue'), 'utf8'));
    const css = descriptor.styles.map((style) => style.content.replace(/\/\*[\s\S]*?\*\//g, '')).join(' ').replace(/\s+/g, ' ');
    const cells = '.assistant-md :deep(.assistant-table th), .assistant-md :deep(.assistant-table td)';
    const narrow = `@media (max-width: 374px) { ${cells} { padding-inline: 4px; } }`;
    // Written after the cells' own padding, which weighs the same.
    expect(css.indexOf(narrow)).toBeGreaterThan(css.indexOf(`${cells} { padding: 4px 6px;`));
  });

  it('its own styles reach everything it paints, quotes, code and links included', async () => {
    const { wrapper } = await mountText(
      '## Caja\n\nUsa `x` y [tus ajustes](/settings).\n\n- uno\n\n1. dos\n\n| A | B |\n|---|---|\n| 1 | 2 |\n| 3 | una nota de cuatro palabras |\n\n> ⚠️ Aviso\n> - tres\n> - cuatro\n\n---\n\nFin.',
    );
    const id = (AssistantMarkdown as { __scopeId?: string }).__scopeId;
    expect(id).toMatch(/^data-v-/);
    const selectors = compiledSelectors(id ?? '');
    // Every element a rule of the stylesheet is written for (a list item takes its look from its list), none of them the
    // last of its parent: a rule for the last one alone does not count.
    const painted = ['h4', 'p', 'code', 'a.assistant-link', 'ul', 'ol', '.assistant-table', 'th', 'td', 'td.assistant-cell-text', 'blockquote', 'blockquote p', 'blockquote ul', 'hr.assistant-rule'];
    const unstyled = painted.filter((query) => {
      const element = wrapper.find(query);
      expect(element.exists(), query).toBe(true);
      return !selectors.some((selector) => element.element.matches(selector));
    });
    expect(unstyled).toEqual([]);
    wrapper.unmount();
  });
});
