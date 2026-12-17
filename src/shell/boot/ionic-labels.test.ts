import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import en from '../locales/en.json';
import es from '../locales/es.json';
import { bootIonicLabels, IONIC_LABELS, LABELLED_CONTROLS } from './ionic-labels';

/** Stands in for a Stencil component: Stencil calls `componentDidRender` on the element after each render. */
class FakeInput extends HTMLElement {
  declare componentDidRender?: () => void;
  render(label = 'reset'): void {
    this.innerHTML = `<input /><button class="input-clear-icon" aria-label="${label}"></button>`;
    this.componentDidRender?.();
  }
}

class FakeDatetime extends HTMLElement {
  declare componentDidRender?: () => void;
  render(): void {
    const root = this.shadowRoot ?? this.attachShadow({ mode: 'open' });
    root.innerHTML = '<button aria-label="Next month"></button>';
    this.componentDidRender?.();
  }
}

bootIonicLabels(['x-label-input', 'x-label-datetime']);
customElements.define('x-label-input', FakeInput);
customElements.define('x-label-datetime', FakeDatetime);

const mounted = <T extends HTMLElement>(tag: string): T => document.body.appendChild(document.createElement(tag) as T);
const clearOf = (input: FakeInput) => input.querySelector('button')?.getAttribute('aria-label');
const tick = () => new Promise((resolve) => setTimeout(resolve));

afterEach(() => {
  document.body.innerHTML = '';
  document.documentElement.lang = 'en';
});

describe('bootIonicLabels', () => {
  it('names the clear button of a text field in the language of the page, never «reset»', () => {
    document.documentElement.lang = 'es';
    const input = mounted<FakeInput>('x-label-input');
    input.render();
    expect(clearOf(input)).toBe('Borrar');
  });

  it('names it again each time the component draws it anew', () => {
    document.documentElement.lang = 'es-ES';
    const input = mounted<FakeInput>('x-label-input');
    input.render();
    input.render();
    expect(clearOf(input)).toBe('Borrar');
  });

  it('leaves alone a name the screen gave it', () => {
    document.documentElement.lang = 'es';
    const input = mounted<FakeInput>('x-label-input');
    input.render('Borrar búsqueda');
    expect(clearOf(input)).toBe('Borrar búsqueda');
  });

  it('names what a component draws inside its shadow root', () => {
    document.documentElement.lang = 'es';
    const datetime = mounted<FakeDatetime>('x-label-datetime');
    datetime.render();
    expect(datetime.shadowRoot?.querySelector('button')?.getAttribute('aria-label')).toBe('Mes siguiente');
  });

  it('follows a change of language without the component drawing again', async () => {
    document.documentElement.lang = 'es';
    const input = mounted<FakeInput>('x-label-input');
    input.render();
    document.documentElement.lang = 'en';
    await tick();
    expect(clearOf(input)).toBe('Clear');
  });
});

describe('the names Ionic writes in English', () => {
  const ionic = dirname(
    createRequire(createRequire(import.meta.url).resolve('@ionic/vue/package.json')).resolve('@ionic/core/package.json'),
  );
  const components = join(ionic, 'components');
  const files = readdirSync(components).filter((name) => name.endsWith('.js'));
  const literals = new Map<string, string[]>();
  for (const file of files) {
    for (const [, label] of readFileSync(join(components, file), 'utf8').matchAll(/"aria-label":"([^"]+)"/g)) {
      literals.set(label, [...(literals.get(label) ?? []), file]);
    }
  }

  it('found some, so the check reads the components it means to', () => {
    expect([...literals.keys()]).toContain('reset');
  });

  it('each have a name of ours, in English and in Spanish', () => {
    expect(Object.keys(IONIC_LABELS).sort()).toEqual([...literals.keys()].sort());
    for (const key of Object.values(IONIC_LABELS)) {
      expect(en.ionicLabels[key as keyof typeof en.ionicLabels], key).toBeTruthy();
      expect(es.ionicLabels[key as keyof typeof es.ionicLabels], key).toBeTruthy();
    }
  });

  it('are written by a component the shell watches', () => {
    const importers = (chunk: string) =>
      files.filter((file) => file.startsWith('ion-') && readFileSync(join(components, file), 'utf8').includes(chunk));
    for (const [label, written] of literals) {
      const tags = written.flatMap((file) => (file.startsWith('ion-') ? [file] : importers(file))).map((file) => file.replace(/\.js$/, ''));
      expect(tags.some((tag) => (LABELLED_CONTROLS as readonly string[]).includes(tag)), label).toBe(true);
    }
  });
});
