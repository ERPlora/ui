import { describe, expect, it } from 'vitest';

import { type Block, type Inline, linkPaths, parseMarkdown, runningText, spokenText } from './markdown';

const text = (value: string): Inline => ({ kind: 'text', text: value });
const paragraph = (...inlines: Inline[]): Block => ({ kind: 'paragraph', inlines });

describe('parseMarkdown', () => {
  it('a text without markdown comes out whole, in one paragraph', () => {
    expect(parseMarkdown('Tienes 3 citas hoy.\nLa primera a las 10.')).toEqual([
      paragraph(text('Tienes 3 citas hoy.\nLa primera a las 10.')),
    ]);
  });

  it('the person no longer sees the asterisks of bold, nor of italics', () => {
    expect(parseMarkdown('Total: **15,00 €** y *sin IVA*')).toEqual([
      paragraph(
        text('Total: '),
        { kind: 'strong', children: [text('15,00 €')] },
        text(' y '),
        { kind: 'em', children: [text('sin IVA')] },
      ),
    ]);
  });

  it('inline code is marked, without its backticks, and nothing inside it is read', () => {
    expect(parseMarkdown('Usa `**no**` aquí')).toEqual([
      paragraph(text('Usa '), { kind: 'code', text: '**no**' }, text(' aquí')),
    ]);
  });

  it('a lone asterisk does not swallow half the answer, nor do two of a multiplication', () => {
    expect(parseMarkdown('Precio * 2')).toEqual([paragraph(text('Precio * 2'))]);
    expect(parseMarkdown('2 * 3 * 4 = 24')).toEqual([paragraph(text('2 * 3 * 4 = 24'))]);
  });

  it('a heading carries its level and not its hashes', () => {
    expect(parseMarkdown('## Ventas de hoy')).toEqual([{ kind: 'heading', level: 2, inlines: [text('Ventas de hoy')] }]);
  });

  it('a bulleted list and a numbered one', () => {
    expect(parseMarkdown('- Uno\n- **Dos**')).toEqual([
      { kind: 'list', ordered: false, items: [[text('Uno')], [{ kind: 'strong', children: [text('Dos')] }]] },
    ]);
    expect(parseMarkdown('1. Primero\n2. Segundo')).toEqual([
      { kind: 'list', ordered: true, items: [[text('Primero')], [text('Segundo')]] },
    ]);
  });

  it('a table is read with its head and its rows', () => {
    expect(parseMarkdown('| Producto | Uds |\n|---|---:|\n| Caña | 12 |\n| Tapa | 3 |')).toEqual([
      {
        kind: 'table',
        head: [[text('Producto')], [text('Uds')]],
        rows: [
          [[text('Caña')], [text('12')]],
          [[text('Tapa')], [text('3')]],
        ],
      },
    ]);
  });

  it('a loose line with bars is no table', () => {
    expect(parseMarkdown('Mesa 1 | Mesa 2')).toEqual([paragraph(text('Mesa 1 | Mesa 2'))]);
  });

  it('a link shows its label, never the brackets nor the path', () => {
    expect(parseMarkdown('Ve a [tus ajustes](/settings#business).')).toEqual([
      paragraph(text('Ve a '), { kind: 'link', path: '/settings#business', label: [text('tus ajustes')] }, text('.')),
    ]);
  });

  it('a web address is never a link: its label stays as text', () => {
    expect(parseMarkdown('Mira [esto](https://evil.example/settings)')).toEqual([paragraph(text('Mira esto'))]);
    expect(parseMarkdown('Mira [esto](//evil.example)')).toEqual([paragraph(text('Mira esto'))]);
  });

  it('a bare path of a screen becomes a link the panel names', () => {
    expect(parseMarkdown('Está en /customer/customers ahora')).toEqual([
      paragraph(text('Está en '), { kind: 'link', path: '/customer/customers', label: null }, text(' ahora')),
    ]);
  });

  it('the path of a web address is not taken for a screen of the app', () => {
    expect(parseMarkdown('Ver https://erplora.com/settings')).toEqual([paragraph(text('Ver https://erplora.com/settings'))]);
  });

  it('a path inside code stays readable whole', () => {
    expect(parseMarkdown('Abre `/settings`')).toEqual([paragraph(text('Abre '), { kind: 'code', text: '/settings' })]);
  });

  it('a list item keeps its link, and emphasis inside a label is read once', () => {
    expect(parseMarkdown('- [**Clientes**](/customer/customers)')).toEqual([
      {
        kind: 'list',
        ordered: false,
        items: [[{ kind: 'link', path: '/customer/customers', label: [{ kind: 'strong', children: [text('Clientes')] }] }]],
      },
    ]);
  });

  it('HTML is text: nothing of the answer is ever interpreted as a tag', () => {
    expect(parseMarkdown('<img src=x onerror=alert(1)>')).toEqual([paragraph(text('<img src=x onerror=alert(1)>'))]);
  });

  // The model sets its warnings apart as quotes; read as text they showed «> ⚠️ …».
  it('a quote is a block of its own, without its «>», and what is inside it is read', () => {
    expect(parseMarkdown('Antes.\n> ⚠️ Solo **una** sesión abierta.\nDespués.')).toEqual([
      paragraph(text('Antes.')),
      {
        kind: 'quote',
        blocks: [paragraph(text('⚠️ Solo '), { kind: 'strong', children: [text('una')] }, text(' sesión abierta.'))],
      },
      paragraph(text('Después.')),
    ]);
  });

  it('consecutive quoted lines are one quote; a blank quoted line parts its paragraphs', () => {
    expect(parseMarkdown('> Uno\n>dos\n>\n> - a\n> - b')).toEqual([
      {
        kind: 'quote',
        blocks: [paragraph(text('Uno\ndos')), { kind: 'list', ordered: false, items: [[text('a')], [text('b')]] }],
      },
    ]);
  });

  it('a blank line ends a quote: the next one is another', () => {
    expect(parseMarkdown('> Uno\n\n> Dos')).toEqual([
      { kind: 'quote', blocks: [paragraph(text('Uno'))] },
      { kind: 'quote', blocks: [paragraph(text('Dos'))] },
    ]);
  });

  it('a quote inside a quote, and a lone «>» paints nothing', () => {
    expect(parseMarkdown('> Fuera\n>> Dentro')).toEqual([
      {
        kind: 'quote',
        blocks: [paragraph(text('Fuera')), { kind: 'quote', blocks: [paragraph(text('Dentro'))] }],
      },
    ]);
    expect(parseMarkdown('>\n>')).toEqual([]);
  });

  it('a «>» inside a line is no quote', () => {
    expect(parseMarkdown('Si el total > 100 €, avisa.')).toEqual([paragraph(text('Si el total > 100 €, avisa.'))]);
  });

  it('a quote is HTML-free as well: a tag inside it is text', () => {
    expect(parseMarkdown('> <script>x</script>')).toEqual([
      { kind: 'quote', blocks: [paragraph(text('<script>x</script>'))] },
    ]);
  });

  // The model parts an answer with «---»; read as text it showed a literal «---».
  it('a line of three dashes, asterisks or underscores alone is a rule, never its marks', () => {
    for (const mark of ['---', '***', '___', '- - -', '* * *', '_ _ _', '-----', '   ***  ']) {
      expect(parseMarkdown(`Pasos.\n\n${mark}\n\nAjustes.`), mark).toEqual([
        paragraph(text('Pasos.')),
        { kind: 'rule' },
        paragraph(text('Ajustes.')),
      ]);
    }
  });

  it('a rule ends the list or the paragraph right above it, and a rule inside a quote stays in it', () => {
    expect(parseMarkdown('1. Abre la caja\n2. Ciérrala\n---\n## Ajustes')).toEqual([
      { kind: 'list', ordered: true, items: [[text('Abre la caja')], [text('Ciérrala')]] },
      { kind: 'rule' },
      { kind: 'heading', level: 2, inlines: [text('Ajustes')] },
    ]);
    expect(parseMarkdown('- Uno\n* * *\n- Dos')).toEqual([
      { kind: 'list', ordered: false, items: [[text('Uno')]] },
      { kind: 'rule' },
      { kind: 'list', ordered: false, items: [[text('Dos')]] },
    ]);
    expect(parseMarkdown('Antes\n---\nDespués')).toEqual([paragraph(text('Antes')), { kind: 'rule' }, paragraph(text('Después'))]);
    expect(parseMarkdown('> Uno\n> ***\n> Dos')).toEqual([
      { kind: 'quote', blocks: [paragraph(text('Uno')), { kind: 'rule' }, paragraph(text('Dos'))] },
    ]);
  });

  it('dashes inside a line, two of them, mixed marks or a word after them are text, never a rule', () => {
    for (const line of ['a --- b', '--', '-*-', '---texto', '***negrita', '    ---']) {
      expect(parseMarkdown(line), line).not.toContainEqual({ kind: 'rule' });
    }
    expect(parseMarkdown('a --- b')).toEqual([paragraph(text('a --- b'))]);
  });

  it('a table keeps its own line of dashes under its head', () => {
    expect(parseMarkdown('| A |\n|---|\n| 1 |\n\n---')).toEqual([
      { kind: 'table', head: [[text('A')]], rows: [[[text('1')]]] },
      { kind: 'rule' },
    ]);
  });
});

describe('runningText', () => {
  const cell = (source: string): Inline[] => {
    const [table] = parseMarkdown(`| A |\n|---|\n| ${source} |`);
    return table.kind === 'table' ? table.rows[0][0] : [];
  };

  it('a cell of four words or more reads as running text, its marks and links counted by their words', () => {
    expect(runningText(cell('Para quien busca un efecto natural'))).toBe(true);
    expect(runningText(cell('Ideal **para** quien [lo pide](/settings)'))).toBe(true);
  });

  it('a label keeps its words whole: a name, an amount, a date, three words at most', () => {
    for (const label of ['Decoloración', 'Mechas balayage', '35,00 €', '9 dic 2026', 'Corte de mujer']) expect(runningText(cell(label)), label).toBe(false);
  });
});

describe('linkPaths', () => {
  it('the screens an answer names, once each and in order', () => {
    const blocks = parseMarkdown('Ve a [Ajustes](/settings) o a /apps; luego [Ajustes](/settings).');
    expect(linkPaths(blocks)).toEqual(['/settings', '/apps']);
  });

  it('a rule names no screen, and the screens around it still count', () => {
    expect(linkPaths(parseMarkdown('Ve a /apps.\n\n---\n\nY a [Ajustes](/settings).'))).toEqual(['/apps', '/settings']);
  });

  it('a screen named inside a quote is one of them', () => {
    expect(linkPaths(parseMarkdown('Mira /apps.\n\n> Ve a [Ajustes](/settings).\n> > Y a /reports.'))).toEqual([
      '/apps',
      '/settings',
      '/reports',
    ]);
  });
});

describe('spokenText («Read aloud»)', () => {
  it('reads the words of an answer, never its marks, a path or the table’s lines', () => {
    const text = '## Ventas\n\nHoy **120 €**, ver [Ajustes](/settings) o /customer/customers.\n\n- uno\n- dos\n\n| Día | Total |\n|---|---|\n| Lunes | 80 € |';
    const nameOf = (path: string) => (path === '/customer/customers' ? 'Clientes' : undefined);
    expect(spokenText(parseMarkdown(text), nameOf)).toBe('Ventas. Hoy 120 €, ver Ajustes o Clientes. uno. dos. Día, Total. Lunes, 80 €.');
    expect(spokenText(parseMarkdown('Mira /reports.'), nameOf)).toBe('Mira.');
  });

  it('says nothing of a rule: never its dashes', () => {
    expect(spokenText(parseMarkdown('Abre la caja.\n\n---\n\n***\n\nCiérrala'))).toBe('Abre la caja. Ciérrala.');
  });

  it('reads a quote’s words, never its «>»', () => {
    expect(spokenText(parseMarkdown('Cierra la caja.\n\n> ⚠️ No se puede **reabrir**\n>\n> - Cuenta el cajón'))).toBe(
      'Cierra la caja. ⚠️ No se puede reabrir. Cuenta el cajón.',
    );
  });
});
