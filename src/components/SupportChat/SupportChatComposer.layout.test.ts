import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Window } from 'happy-dom';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const HERE = dirname(fileURLToPath(import.meta.url));
const SFC = readFileSync(join(HERE, 'SupportChatComposer.vue'), 'utf8');
const STYLE = /<style scoped>([\s\S]*?)<\/style>/.exec(SFC)?.[1] ?? '';

// Two invoices attached before sending, «factura-distribuciones-norte.pdf» and «factura-bodegas-ribera.pdf», have to be
// told apart before one is removed, as in Gmail or WhatsApp Web. happy-dom lays nothing out, so what is checked is the
// stylesheet the box applies to its list of files, computed in a window as wide as a desktop and as a phone.
describe.each([1440, 375])('SupportChatComposer: the files about to be sent, %ipx wide', (width) => {
  let win: Window;
  const style = (selector: string, prop: string): string =>
    win.getComputedStyle(win.document.querySelector(selector)!).getPropertyValue(prop);

  beforeAll(() => {
    win = new Window({ width, height: 900 });
    win.document.head.innerHTML = `<style>${STYLE}</style>`;
    win.document.body.innerHTML = `
      <ul class="support-chat-composer__files">
        <li class="support-chat-composer__file">
          <span class="support-chat-composer__preview"></span>
          <span class="support-chat-composer__about">
            <span class="support-chat-composer__name">factura-distribuciones-norte.pdf</span>
            <span class="support-chat-composer__size">2,1 kB</span>
          </span>
          <button type="button" class="support-chat-composer__remove"></button>
        </li>
      </ul>`;
  });

  afterAll(async () => {
    await win.happyDOM.close();
  });

  // A grid of columns as many as fit the width gave each file a column of 10rem, two files or eight, and left its name 52px.
  it('gives each file the width its name needs, and lays the next one beside it or under it', () => {
    expect(style('.support-chat-composer__files', 'display')).toBe('flex');
    expect(style('.support-chat-composer__files', 'flex-wrap')).toBe('wrap');
    expect(style('.support-chat-composer__files', 'grid-template-columns')).toMatch(/^(?:none)?$/);
    expect(style('.support-chat-composer__file', 'max-width')).toBe('100%');
    // A fixed box in the row (10rem again) would break the name into lines of six letters.
    expect(style('.support-chat-composer__file', 'flex-basis')).toMatch(/^(?:auto)?$/);
    expect(style('.support-chat-composer__file', 'width')).toMatch(/^(?:auto)?$/);
  });

  it('shows the whole name, on more than one line when it is longer than the row, never cut short', () => {
    expect(style('.support-chat-composer__name', 'white-space')).toMatch(/^(?:normal)?$/);
    expect(style('.support-chat-composer__name', 'text-overflow')).not.toBe('ellipsis');
    expect(style('.support-chat-composer__about', 'min-width')).toMatch(/^0(?:px)?$/);
  });
});
