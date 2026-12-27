// @vitest-environment node
// A field with no border shows where it is only by its fill. In dark, the theme's ramp of greys starts at the very
// colour of a card and of a list row, so a field filled with its first step is not there: only its hint shows, loose
// on the panel. Every such field of the library is measured, in every theme, against every surface it may sit on.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';
import { parse } from 'vue/compiler-sfc';

import {
  blocks,
  colour,
  contrast,
  FILL_SEPARATION,
  painted,
  plain,
  surfacesOf,
  themes,
} from './components/__tests__/themeContrast';

const SRC = fileURLToPath(new URL('.', import.meta.url));
const ELEMENT = 1;
const ATTRIBUTE = 6;
/** Inputs a person does not type in: they draw no text box. */
const NOT_TYPED = /^(?:file|checkbox|radio|hidden|color|range|button|submit|reset|image)$/;
const BORDER = /^border(?:-(?:top|right|bottom|left|block|inline)(?:-(?:start|end))?)?$/;
const NO_FILL = /^(?:transparent|none|inherit)$/;

interface TemplateNode {
  readonly type: number;
  readonly tag?: string;
  readonly props?: readonly { readonly type: number; readonly name: string; readonly value?: { readonly content: string } }[];
  readonly children?: readonly TemplateNode[];
}

export interface BorderlessField {
  readonly field: string;
  readonly fill: string;
}

const attribute = (node: TemplateNode, name: string): string | undefined =>
  node.props?.find((prop) => prop.type === ATTRIBUTE && prop.name === name)?.value?.content;

/** The classes of the text boxes in a template: `<textarea>`, `<select>` and every `<input>` a person types in. */
function fieldClasses(node: TemplateNode): string[] {
  const own =
    node.type === ELEMENT && ['input', 'textarea', 'select'].includes(node.tag ?? '') && !NOT_TYPED.test(attribute(node, 'type') ?? 'text')
      ? (attribute(node, 'class') ?? '').split(/\s+/).filter(Boolean)
      : [];
  return [...own, ...(node.children ?? []).flatMap(fieldClasses)];
}

/** The `property: value` pairs of the rules whose selector is exactly `selector`, in order. */
const declarations = (css: string, selector: string): [string, string][] =>
  blocks(css, selector).flatMap((body) =>
    body.split(';').flatMap((pair) => {
      const at = pair.indexOf(':');
      return at < 0 ? [] : [[pair.slice(0, at).trim(), pair.slice(at + 1).trim()] as [string, string]];
    }),
  );

/** The text boxes of a single-file component whose own rule paints a fill and draws no border. */
export function borderlessFills(sfc: string): BorderlessField[] {
  const { descriptor } = parse(sfc);
  const css = plain(descriptor.styles.map((style) => style.content).join('\n'));
  const root = descriptor.template?.ast as TemplateNode | undefined;
  return (root ? fieldClasses(root) : []).flatMap((name) => {
    const rule = declarations(css, `.${name}`);
    const fill = rule.filter(([property]) => property === 'background' || property === 'background-color').at(-1)?.[1];
    const bordered = rule.some(([property, value]) => BORDER.test(property) && !/^(?:0|none)\b/.test(value));
    return fill && !NO_FILL.test(fill) && !bordered ? [{ field: `.${name}`, fill }] : [];
  });
}

function components(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === '__tests__' || entry.name === 'node_modules' ? [] : components(path);
    return entry.name.endsWith('.vue') ? [path] : [];
  });
}

const sfc = (template: string, style: string): string => `<template>${template}</template>\n<style scoped>${style}</style>`;

describe('a field with no border stands out from what it sits on', () => {
  it('finds the text boxes that paint a fill and draw no border, and nothing else', () => {
    const planted = sfc(
      `<div>
        <input class="a" type="search" :aria-activedescendant="i >= 0 ? 'x' : undefined">
        <textarea class="b" />
        <input class="c">
        <input class="d" type="file">
        <select class="e" />
        <input class="f">
      </div>`,
      `.a { border: 0; background: var(--ion-color-step-50); }
       .b { background-color: #eee; }
       .c { border: 1px solid #ccc; background: #eee; }
       .d { border: 0; background: #eee; }
       .e { border: none; background: transparent; }
       .f { border: 0; border-bottom: 1px solid #ccc; background: #eee; }`,
    );
    expect(borderlessFills(planted)).toEqual([
      { field: '.a', fill: 'var(--ion-color-step-50)' },
      { field: '.b', fill: '#eee' },
    ]);
  });

  it('measures the grey of the light theme on a white card as the least a fill may stand out', () => {
    const light = themes().find(({ name }) => name === 'default light');
    const card = colour('var(--ion-card-background)', light!.scope);
    const grey = painted('var(--ion-color-step-50)', card, light!.scope);
    expect(contrast(grey, card)).toBeGreaterThanOrEqual(FILL_SEPARATION);
  });

  it('counts as lost the first grey on a dark card and a faint wash of the text colour', () => {
    const dark = themes().find(({ name }) => name === 'default dark');
    const card = colour('var(--ion-card-background)', dark!.scope);
    const grey = painted('var(--ion-color-step-50)', card, dark!.scope);
    const faint = painted('color-mix(in srgb, var(--ion-text-color, #1a1c20) 1%, transparent)', card, dark!.scope);
    expect(contrast(grey, card)).toBeLessThan(FILL_SEPARATION);
    expect(contrast(faint, card)).toBeLessThan(FILL_SEPARATION);
  });

  it('no such field of the library is lost on a surface, in any theme', () => {
    const fields = components(SRC).flatMap((file) =>
      borderlessFills(readFileSync(file, 'utf8')).map((found) => ({ ...found, file: relative(SRC, file) })),
    );
    expect(fields.length).toBeGreaterThan(0);
    const lost = themes().flatMap((theme) =>
      surfacesOf(theme).flatMap((surface) => {
        const under = colour(`var(${surface})`, theme.scope);
        return fields
          .map(({ file, field, fill }) => ({ where: `${file} ${field}`, ratio: contrast(painted(fill, under, theme.scope), under) }))
          .filter(({ ratio }) => ratio < FILL_SEPARATION)
          .map(({ where, ratio }) => `${theme.name}, ${surface}, ${where}: ${ratio.toFixed(2)}:1`);
      }),
    );
    expect(lost, 'give the field a border, or a wash of the text colour over what it sits on').toEqual([]);
  });
});
