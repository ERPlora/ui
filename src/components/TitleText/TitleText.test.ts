import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mount } from '@vue/test-utils';
import { Window } from 'happy-dom';
import { describe, expect, it } from 'vitest';
import { h } from 'vue';

import TitleText from './TitleText.vue';

const STYLE = /<style scoped>([\s\S]*?)<\/style>/.exec(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'TitleText.vue'), 'utf8'))?.[1] ?? '';

const drawn = (text: string) => mount({ render: () => h('span', { class: 'title' }, [h(TitleText, { text })]) }).get('.title');

describe('TitleText: the words of a title, with their numbers whole', () => {
  it('reads as it was given, a number joined by a hyphen in a piece of its own', () => {
    const title = drawn('¿Marcar F2026-000001 como pagada?');
    expect(title.element.textContent).toBe('¿Marcar F2026-000001 como pagada?');
    expect(title.findAll('.ep-title-text__whole').map((piece) => piece.text())).toEqual(['F2026-000001']);
  });

  it('leaves the words alone when there is no such number', () => {
    const title = drawn('Editar María Fernández-Villaverde');
    expect(title.element.textContent).toBe('Editar María Fernández-Villaverde');
    expect(title.findAll('.ep-title-text__whole')).toHaveLength(0);
  });

  it('draws that piece as one box as wide as the line at most: whole on the next line, broken only if wider than it', async () => {
    const win = new Window({ width: 1440, height: 900 });
    win.document.head.innerHTML = `<style>${STYLE}</style>`;
    win.document.body.innerHTML = '<span class="ep-title-text__whole">20261231-0005</span>';
    const style = win.getComputedStyle(win.document.querySelector('.ep-title-text__whole')!);
    const box = { display: style.display, maxWidth: style.maxWidth };
    await win.happyDOM.close();
    expect(box).toEqual({ display: 'inline-block', maxWidth: '100%' });
  });
});
