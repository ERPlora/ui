import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import en from '../locales/en.json';
import es from '../locales/es.json';
import { bootIonicLabels, IONIC_LABELS, LABELLED_CONTROLS } from './ionic-labels';

/** A scoped Stencil component (`ion-input`): it draws in its own light DOM, and Stencil calls `componentDidRender` on
 *  the element after each render. */
class FakeInput extends HTMLElement {
  declare componentDidRender?: () => void;
  render(label = 'reset'): void {
    this.innerHTML = `<input /><button class="input-clear-icon" aria-label="${label}"></button>`;
    this.componentDidRender?.();
  }
}

/** Ionic's `ion-button`: a name given to the element goes to the native button inside its own shadow root, and the
 *  element loses it; a name given again later goes there too. */
class FakeIonButton extends HTMLElement {
  static observedAttributes = ['aria-label'];
  constructor() {
    super();
    this.attachShadow({ mode: 'open' }).innerHTML = '<button class="button-native"></button>';
  }
  attributeChangedCallback(_name: string, _old: string | null, name: string | null): void {
    if (name === null) return;
    this.shadowRoot!.querySelector('button')!.setAttribute('aria-label', name);
    this.removeAttribute('aria-label');
  }
}

/** A shadow Stencil component (`ion-datetime`) that draws its arrows and its year toggle as `ion-button`s and, as
 *  Stencil, writes a name again only when it changes: the toggle's says whether the years are showing. */
class FakeDatetime extends HTMLElement {
  declare componentDidRender?: () => void;
  showingYears = false;
  private drawn = new Map<string, string>();
  render(): void {
    const root = this.shadowRoot ?? this.attachShadow({ mode: 'open' });
    const names = {
      previous: 'Previous month',
      next: 'Next month',
      years: this.showingYears ? 'Hide year picker' : 'Show year picker',
    };
    for (const [part, name] of Object.entries(names)) {
      let button = root.querySelector(`[data-part="${part}"]`);
      if (!button) {
        button = root.appendChild(document.createElement('x-label-button'));
        button.setAttribute('data-part', part);
      }
      if (this.drawn.get(part) !== name) button.setAttribute('aria-label', name);
      this.drawn.set(part, name);
    }
    this.componentDidRender?.();
  }
}

bootIonicLabels(['x-label-input', 'x-label-datetime']);
customElements.define('x-label-input', FakeInput);
customElements.define('x-label-button', FakeIonButton);
customElements.define('x-label-datetime', FakeDatetime);

const mounted = <T extends HTMLElement>(tag: string): T => document.body.appendChild(document.createElement(tag) as T);
const clearOf = (input: FakeInput) => input.querySelector('button')?.getAttribute('aria-label');
/** What a screen reader hears of each button of the calendar: the name of the native button inside. */
const heard = (datetime: FakeDatetime) =>
  [...datetime.shadowRoot!.querySelectorAll('x-label-button')].map((button) => [
    button.getAttribute('aria-label'),
    button.shadowRoot!.querySelector('button')!.getAttribute('aria-label'),
  ]);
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

  it('names the buttons a component draws as ion-button, whose name lives in the button inside', () => {
    document.documentElement.lang = 'es';
    const datetime = mounted<FakeDatetime>('x-label-datetime');
    datetime.render();
    expect(heard(datetime)).toEqual([
      [null, 'Mes anterior'],
      [null, 'Mes siguiente'],
      [null, 'Mostrar el selector de año'],
    ]);
  });

  it('names again a name the component changes when it draws again', () => {
    document.documentElement.lang = 'es';
    const datetime = mounted<FakeDatetime>('x-label-datetime');
    datetime.render();
    datetime.showingYears = true;
    datetime.render();
    expect(heard(datetime)[2]).toEqual([null, 'Ocultar el selector de año']);
  });

  it('follows a change of language without the component drawing again', async () => {
    document.documentElement.lang = 'es';
    const input = mounted<FakeInput>('x-label-input');
    const datetime = mounted<FakeDatetime>('x-label-datetime');
    input.render();
    datetime.render();
    document.documentElement.lang = 'en';
    await tick();
    expect(clearOf(input)).toBe('Clear');
    expect(heard(datetime).map(([, name]) => name)).toEqual(['Previous month', 'Next month', 'Show year picker']);
  });
});

/** The names a component's code writes in English: fixed ones (`"aria-label":"Next month"`, and both of
 *  `"aria-label":cond?"Hide password":"Show password"`) and those it composes from a template. */
function englishNames(source: string): { fixed: string[]; composed: string[] } {
  const fixed = [
    ...[...source.matchAll(/"aria-label":"([^"]+)"/g)].map(([, name]) => name),
    ...[...source.matchAll(/"aria-label":[\w.$]+\?"([^"]+)":"([^"]+)"/g)].flatMap(([, shown, hidden]) => [shown, hidden]),
  ];
  const composed = [...source.matchAll(/"aria-label":`([^`]+)`/g)].map(([, template]) => template.replace(/\$\{[^}]*\}/g, '${…}'));
  return { fixed, composed };
}

describe('englishNames', () => {
  it('finds a fixed name, both of a conditional one and a composed one, and no name that comes from data', () => {
    const source =
      'n("button",{"aria-label":"reset"}),n("button",{"aria-label":this.showMonthAndYear?"Hide year picker":"Show year picker"}),' +
      'n("button",{"aria-label":m?"Hide password":"Show password"}),n("input",{"aria-label":`Input ${o+1} of ${f}`}),' +
      'n("button",{"aria-label":j}),n("menu",{"aria-label":n["aria-label"]||null})';
    expect(englishNames(source)).toEqual({
      fixed: ['reset', 'Hide year picker', 'Show year picker', 'Hide password', 'Show password'],
      composed: ['Input ${…} of ${…}'],
    });
  });
});

describe('the names Ionic writes in English', () => {
  const ionic = dirname(
    createRequire(createRequire(import.meta.url).resolve('@ionic/vue/package.json')).resolve('@ionic/core/package.json'),
  );
  const components = join(ionic, 'components');
  const files = readdirSync(components).filter((name) => name.endsWith('.js'));
  const fixed = new Map<string, string[]>();
  const composed = new Set<string>();
  for (const file of files) {
    const names = englishNames(readFileSync(join(components, file), 'utf8'));
    for (const name of names.fixed) fixed.set(name, [...(fixed.get(name) ?? []), file]);
    for (const name of names.composed) composed.add(`${file}: ${name}`);
  }

  it('found some, so the check reads the components it means to', () => {
    expect([...fixed.keys()]).toEqual(expect.arrayContaining(['reset', 'Next month', 'Show year picker', 'Hide password']));
  });

  it('each have a name of ours, in English and in Spanish', () => {
    expect(Object.keys(IONIC_LABELS).sort()).toEqual([...fixed.keys()].sort());
    for (const key of Object.values(IONIC_LABELS)) {
      expect(en.ionicLabels[key as keyof typeof en.ionicLabels], key).toBeTruthy();
      expect(es.ionicLabels[key as keyof typeof es.ionicLabels], key).toBeTruthy();
    }
  });

  it('are written by a component the shell watches', () => {
    const importers = (chunk: string) =>
      files.filter((file) => file.startsWith('ion-') && readFileSync(join(components, file), 'utf8').includes(chunk));
    for (const [label, written] of fixed) {
      const tags = written.flatMap((file) => (file.startsWith('ion-') ? [file] : importers(file))).map((file) => file.replace(/\.js$/, ''));
      expect(tags.some((tag) => (LABELLED_CONTROLS as readonly string[]).includes(tag)), label).toBe(true);
    }
  });

  it('compose only the box names of ion-input-otp, which no screen of ERPlora uses', () => {
    expect([...composed]).toEqual(['ion-input-otp.js: Input ${…} of ${…}']);
  });
});
