import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Window } from 'happy-dom';
import { describe, expect, it } from 'vitest';

const HERE = dirname(fileURLToPath(import.meta.url));

describe('FormModal: layout (CSS, read from the stylesheet or computed in a happy-dom window)', () => {
  const sfc = readFileSync(join(HERE, 'FormModal.vue'), 'utf8');

  it('is a centred card on desktop, 480px (md) or 420px (sm) wide, its height by its content', () => {
    expect(sfc).toMatch(/ion-modal\.ep-form-modal\s*\{[^}]*--width:\s*480px;[^}]*--height:\s*auto;/);
    expect(sfc).toMatch(/ion-modal\.ep-form-modal\[data-size='sm'\]\s*\{[^}]*--width:\s*420px;/);
  });

  // As in Material 3 and iOS, a form on a phone is a sheet from the bottom as tall as its fields, never a full-height
  // page with most of the screen empty under one field; it grows to 90% of the screen and then its fields scroll
  // between the title and the buttons. A confirmation (`phoneLayout: 'card'`, ConfirmDialog) stays the centred card at
  // every width.
  const STYLE = /<style>([\s\S]*?)<\/style>/.exec(sfc)?.[1] ?? '';

  // A select keeps what it has chosen on one line, so its minimum width is that line's, and the
  // one-column grid of a form grows to it, every field with it. Inside a dialog the chosen text takes the lines it needs.
  it('a select wraps what it has chosen, so no field grows past the dialog', () => {
    expect(STYLE).toMatch(/ion-modal\.ep-form-modal ion-select::part\(text\)\s*\{[^}]*white-space:\s*normal;/);
  });

  // An outlined select floats its label over the top edge of its box, down to 8px inside it, and centres what it
  // has chosen in the 56px box, under Ionic's 1px margin. Measured in Chromium (a Hub form, lines of 18px): one line
  // starts at 19.5 and two at 10.5, clear of the label; three or more fill the box from 1px, and the label lies on them.
  // happy-dom lays nothing out and has no `::part`, so these numbers are the ones of that measure.
  describe('what an outlined select has chosen, against its floating label', () => {
    const LINE = 18;
    const BOX = 56;
    const IONIC_MARGIN = 1;
    const LABEL_BOTTOM = 8;
    // The shared theme says it once for every outlined select, those of a dialog included.
    const THEME = readFileSync(join(HERE, '../../shell/theme/polish.css'), 'utf8');
    const OUTLINED_TEXT = /(?:^|\})\s*ion-select\.select-fill-outline::part\(text\)\s*\{([^}]*)\}/m;
    const padding = (): number => Number(/padding-block:\s*([\d.]+)px;/.exec(OUTLINED_TEXT.exec(THEME)?.[1] ?? '')?.[1] ?? 0);

    it('three lines or more start clear of the label, where two lines start', () => {
      const twoLinesStartAt = IONIC_MARGIN + (BOX - IONIC_MARGIN - 2 * LINE) / 2;
      const manyLinesStartAt = IONIC_MARGIN + padding();
      expect(manyLinesStartAt).toBeGreaterThan(LABEL_BOTTOM);
      expect(manyLinesStartAt).toBe(twoLinesStartAt);
    });

    it('one or two lines keep the height of any other field', () => {
      expect(IONIC_MARGIN + 2 * LINE + 2 * padding()).toBeLessThanOrEqual(BOX);
    });

    it('the dialog does not say it a second time', () => {
      expect(STYLE).not.toMatch(/select-fill-outline/);
    });

    // Without `fill` the label takes its own line above the text and a compact select keeps its height.
    it('a select that is not outlined gets no extra room', () => {
      expect(STYLE).not.toMatch(/ion-modal\.ep-form-modal ion-select::part\(text\)\s*\{[^}]*padding/);
    });
  });

  /** The content shrinks to the window: a column down to the body, which scrolls and has no cap of its own (happy-dom
   *  leaves a property no rule declares empty, where a browser says `none`). */
  function expectContentShrinks(host: Record<string, string>, body: Record<string, string>): void {
    expect(host.display).toBe('flex');
    expect(host['flex-direction']).toBe('column');
    expect(host['min-height']).toBe('0');
    expect(body['overflow-y']).toBe('auto');
    expect(body['min-height']).toBe('0');
    expect(body['max-height']).toMatch(/^(?:none)?$/);
  }

  /** The dialog's stylesheet applied in a window `width` px wide (happy-dom computes the media
   *  queries, not the layout), on the DOM FormModal and Ionic render. */
  async function styleAt(width: number, phoneLayout: string, size = 'md', height = 844) {
    const win = new Window({ width, height });
    // A phone with a gesture bar: Ionic says its height in `--ion-safe-area-bottom`.
    win.document.head.innerHTML = `<style>:root { --ion-safe-area-bottom: 34px; }</style><style>${STYLE}</style>`;
    win.document.body.innerHTML = `
      <ion-modal class="ep-form-modal" data-size="${size}" data-phone-layout="${phoneLayout}">
        <div class="ion-delegate-host ion-page"><div class="ep-form-modal__content">
          <form class="ep-form-modal__form"><div class="ep-form-modal__body"></div><div class="ep-form-modal__footer"></div></form>
        </div></div>
      </ion-modal>`;
    /** The computed values of `props` on `selector`, read before the window closes. */
    const read = (selector: string, props: string[]): Record<string, string> => {
      const style = win.getComputedStyle(win.document.querySelector(selector)!);
      return Object.fromEntries(props.map((prop) => [prop, style.getPropertyValue(prop)]));
    };
    const styles = {
      modal: read('ion-modal', ['--width', '--max-width', '--height', '--max-height', '--border-radius', 'align-items']),
      host: read('.ion-delegate-host', ['display', 'flex-direction', 'min-height', 'max-height', 'flex-grow']),
      content: read('.ep-form-modal__content', ['flex-grow']),
      form: read('.ep-form-modal__form', ['flex-grow']),
      body: read('.ep-form-modal__body', ['overflow-y', 'min-height', 'max-height', 'flex-grow']),
      footer: read('.ep-form-modal__footer', ['padding-bottom']),
    };
    await win.happyDOM.close();
    return styles;
  }

  it('below 640px a form is a sheet from the bottom, as tall as its content up to 90% of the page, the fields scrolling inside', async () => {
    const { modal, host, body } = await styleAt(390, 'sheet');
    expect(modal['--width']).toBe('100%');
    expect(modal['--height']).toBe('auto');
    expect(modal['--max-height']).toBe('90%');
    expect(modal['align-items']).toBe('flex-end');
    // The sheet's rounded top (--ep-radius-sheet-top, 18px 18px 0 0 without the theme).
    expect(modal['--border-radius']).toBe('18px 18px 0 0');
    // The content shrinks to the sheet, so the body scrolls instead of being cut off.
    expectContentShrinks(host, body);
  });

  it('a confirmation (`phoneLayout: card`) stays the centred card below 640px: never a sheet', async () => {
    const { modal } = await styleAt(390, 'card', 'sm');
    expect(modal['--width']).toBe('420px');
    expect(modal['--max-width']).toBe('calc(100% - 32px)');
    expect(modal['--height']).toBe('auto');
    expect(modal['align-items']).not.toBe('flex-end');
    expect(modal['--border-radius']).not.toBe('18px 18px 0 0');
  });

  // A long form on a phone (`phoneLayout: fullscreen`) takes the whole screen, as Material's full-screen dialog and
  // the iOS form sheet on a phone do: the title and the buttons stay put, the fields scroll between them, and the
  // buttons stay clear of the system's gesture bar.
  it('below 640px a full-screen form covers the page, the fields filling and scrolling between title and buttons', async () => {
    const { modal, host, content, form, body, footer } = await styleAt(390, 'fullscreen', 'xl');
    expect(modal['--width']).toBe('100%');
    expect(modal['--max-width']).toBe('100%');
    expect(modal['--height']).toBe('100%');
    expect(modal['--max-height']).toBe('100%');
    expect(modal['--border-radius']).toBe('0');
    for (const [name, part] of Object.entries({ host, content, form, body })) expect(part['flex-grow'], name).toBe('1');
    expectContentShrinks(host, body);
    expect(footer['padding-bottom']).toBe('calc(16px + 34px)');
  });

  it('the sheet keeps the buttons clear of the gesture bar too, and only the full-screen form fills the page', async () => {
    const sheet = await styleAt(390, 'sheet');
    expect(sheet.footer['padding-bottom']).toBe('calc(16px + 34px)');
    expect(sheet.body['flex-grow']).not.toBe('1');
    const wide = await styleAt(1024, 'fullscreen', 'xl');
    expect(wide.body['flex-grow']).not.toBe('1');
    expect(wide.footer['padding-bottom']).not.toMatch(/34px/);
  });

  it('from 640px the three are the centred card', async () => {
    for (const layout of ['sheet', 'card', 'fullscreen']) {
      const { modal } = await styleAt(1024, layout);
      expect(modal['--width'], layout).toBe('480px');
      expect(modal['--height'], layout).toBe('auto');
      expect(modal['align-items'], layout).not.toBe('flex-end');
    }
  });

  // A tablet in landscape is a low screen (1280×761 CSS px). A footer of six actions wraps into three rows, and with
  // only the body capped the buttons fell past the bottom of the dialog, cut off. The content shrinks to the dialog,
  // so the fields scroll between the title and the buttons, which always show. The body has no cap of its own: one in
  // `vh` grew past the page with Chrome's address bar and the interface size.
  it('from 640px the content shrinks to the dialog, so a tall footer stays inside it on a low screen', async () => {
    const { modal, host, body } = await styleAt(1280, 'sheet', 'md', 761);
    expect(modal['--max-height']).toBe('calc(100% - 32px)');
    expectContentShrinks(host, body);
  });

  // The window is capped by the page it opens on, never by the viewport: in Chrome on an Android tablet or phone `vh`
  // also counts the screen under the address bar (the page of a tablet in landscape is 665 px high, `100vh` 721), and
  // with the interface at 120 % (My profile zooms the page) `vh` and `vw` grow with the zoom, past the window. Ionic
  // sizes its wrapper (the `content` part) with these caps; the wrapper is a column, so what is in it shrinks to them.
  // happy-dom lays nothing out and has no `::part`: Chromium measures it in the Hub's e2e.
  it('the window is capped by the page, never by the viewport, and its content shrinks to it', () => {
    const caps = [...STYLE.matchAll(/--max-(?:height|width):\s*([^;]+);/g)].map(([, value]) => value);
    expect(caps).toEqual(['calc(100% - 32px)', 'calc(100% - 32px)', '100%', '90%', '100%', '100%']);
    expect(STYLE).not.toMatch(/--max-height:[^;]*v[hwbi]|--max-width:[^;]*v[hwbi]/);
    expect(STYLE).toMatch(/ion-modal\.ep-form-modal::part\(content\)\s*\{[^}]*display:\s*flex;[^}]*flex-direction:\s*column;/);
  });

  // A refusal scrolls the first marked field to the top edge of the body (`block: 'nearest'`), and an outlined field
  // floats its label over its top border, outside its box: at 375×667 «SKU» showed only its lower half. The field
  // keeps above it the room the body's padding gives its first field, wherever it sits in the form's grid.
  it('a field the refusal scrolls to keeps room above it for its floating label', async () => {
    const win = new Window({ width: 375, height: 667 });
    win.document.head.innerHTML = `<style>${STYLE}</style>`;
    win.document.body.innerHTML = `
      <ion-modal class="ep-form-modal" data-phone-layout="sheet">
        <div class="ep-form-modal__body ion-padding">
          <div class="grid"><ion-input></ion-input><ion-select></ion-select><ion-textarea></ion-textarea></div>
        </div>
      </ion-modal>`;
    const fields = [...win.document.querySelectorAll('ion-input, ion-select, ion-textarea')];
    const margins = fields.map((field) => win.getComputedStyle(field).getPropertyValue('scroll-margin-top'));
    await win.happyDOM.close();
    expect(margins).toEqual(['16px', '16px', '16px']);
  });

  // Over another window (a sheet, another dialog) the shell's rule speaks (`shell/theme/stacked-modals.css`): Ionic's
  // core.css drops the backdrop and the shadow of a modal opened over another one, and the shell gives them back. The
  // card is narrower than a sheet (600px wide on a tablet) and the phone's sheet is only as tall as its fields, so what is
  // behind would show around it, neither dimmed nor apart. The dialog says its own backdrop, 0.6 in dark, with the token
  // that Ionic's lone modal and the shell's rule both read, so it holds alone and over another window.
  describe('over another window', () => {
    const IONIC = readFileSync(join(HERE, '../../../node_modules/@ionic/vue/css/core.css'), 'utf8');
    const STACKED = readFileSync(join(HERE, '../../shell/theme/stacked-modals.css'), 'utf8');
    const SHADOW = '0 18px 50px rgba(17, 24, 39, 0.18)';

    /** `front` presented after an open sheet (none with `alone`), with the dialog's stylesheet, Ionic's and the shell's
     *  rule for stacked windows, in a window `width` px wide. */
    async function over(width: number, front: string, dark = false, alone = false) {
      const win = new Window({ width, height: 844 });
      if (dark) win.document.documentElement.classList.add('ion-palette-dark');
      // The dialog's rules first: they must win by what they say, not by coming after Ionic's (the bundle sets the order).
      win.document.head.innerHTML = `<style>:root { --ep-shadow-modal: ${SHADOW}; }</style><style>${STYLE}</style><style>${IONIC}</style><style>${STACKED}</style>`;
      win.document.body.innerHTML = `<ion-app>
        ${alone ? '' : '<ion-modal class="ios modal-default show-modal" data-testid="sheet"></ion-modal>'}
        ${front}
      </ion-app>`;
      const style = win.getComputedStyle(win.document.querySelector('[data-testid=front]')!);
      const read = {
        backdrop: style.getPropertyValue('--backdrop-opacity'),
        own: style.getPropertyValue('--ion-backdrop-opacity'),
        shadow: style.getPropertyValue('--box-shadow'),
      };
      await win.happyDOM.close();
      return read;
    }
    const dialog = (phoneLayout: string, size = 'md') =>
      `<ion-modal class="ep-form-modal ios modal-default show-modal" data-testid="front" data-size="${size}" data-phone-layout="${phoneLayout}"></ion-modal>`;

    it.each([
      [1440, 'sheet', 'md'],
      [820, 'sheet', 'md'],
      [1440, 'card', 'sm'],
      [390, 'sheet', 'md'],
      [390, 'card', 'sm'],
    ])('at %ipx (%s, %s) it dims the window behind as Ionic dims a lone modal, and keeps its shadow', async (width, layout, size) => {
      const { backdrop, shadow } = await over(width, dialog(layout, size));
      expect(backdrop).toBe('0.4');
      expect(shadow).toBe(SHADOW);
    });

    it('dark: the backdrop of a dialog over another window is as deep as the one over a page', async () => {
      expect((await over(1440, dialog('sheet'), true)).backdrop).toBe('0.6');
    });

    // Over a page, Ionic's `:host` (which happy-dom does not apply) reads the token: 0.4 by default, the dialog's 0.6 in dark.
    it('over a page it keeps its shadow and tells Ionic its 0.6 backdrop in dark', async () => {
      expect(await over(1440, dialog('sheet'), false, true)).toEqual({ backdrop: '', own: '', shadow: SHADOW });
      expect((await over(1440, dialog('sheet'), true, true)).own).toBe('0.6');
    });

    it('has no rule of its own for a window over another one: the shell\'s is the only one', () => {
      expect(STYLE).not.toMatch(/show-modal/);
    });
  });

  // A sheet that opens on what it shows (a dish's description, an order's lines) marks that block `data-autofocus` with
  // `tabindex="-1"`: the focus lands there so a phone's keyboard stays down and a screen reader starts reading there.
  // Safari on an iPhone draws its ring around it, and a block nobody presses looks like a field or an error.
  // happy-dom computes no `outline`, so this asks which rule of the dialog's stylesheet turns the ring off for what has
  // the focus.
  describe('the block a sheet opens on', () => {
    // A style rule, or one grouping others (`@media`).
    interface Rule {
      cssRules?: ArrayLike<Rule>;
      selectorText?: string;
      style?: { getPropertyValue: (name: string) => string };
    }

    function ringTurnedOff(markup: string): boolean {
      const win = new Window({ width: 375, height: 667 });
      win.document.head.innerHTML = `<style>${STYLE}</style>`;
      win.document.body.innerHTML = markup;
      const target = win.document.querySelector('[data-testid=target]') as unknown as HTMLElement;
      target.focus();
      expect(win.document.activeElement).toBe(target);
      const top = [...win.document.styleSheets[0].cssRules] as unknown as Rule[];
      const rules = top.flatMap((rule) => [rule, ...Array.from(rule.cssRules ?? [])]);
      return rules.some(
        (rule) => rule.style?.getPropertyValue('outline-style') === 'none' && !!rule.selectorText && target.matches(rule.selectorText),
      );
    }
    const inDialog = (markup: string): string => `<ion-modal class="ep-form-modal">${markup}</ion-modal>`;

    it('takes the focus without a ring', () => {
      expect(ringTurnedOff(inDialog('<div data-autofocus tabindex="-1" data-testid="target">About</div>'))).toBe(true);
    });

    it('a field marked to open on, a button and such a block outside a dialog keep the browser\'s ring', () => {
      expect(ringTurnedOff(inDialog('<input data-autofocus data-testid="target">'))).toBe(false);
      expect(ringTurnedOff(inDialog('<button data-testid="target">Add</button>'))).toBe(false);
      expect(ringTurnedOff('<div data-autofocus tabindex="-1" data-testid="target">About</div>')).toBe(false);
    });
  });

  it('uses Ionic\'s spacing class and our tokens, never an `ok-*` one', () => {
    expect(sfc).toMatch(/ion-padding/);
    expect(sfc).not.toMatch(/--ok-|\bok-[a-z]/);
  });
});
