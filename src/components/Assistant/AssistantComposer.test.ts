import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { accessibleName, configure, flush, memoryStorage, mountAssistant } from './__tests__/mount-assistant';
import { FakeRecognition, microphone } from './__tests__/speech';
import { type AssistantToolFile } from './config';
import { configureAssistant } from './config';
import { type Assistant, createAssistant, installAssistant } from './state';
import type { TurnBody, TurnOptions } from './stream';
import AssistantComposer from './AssistantComposer.vue';

let assistant: Assistant;
let posted: TurnBody[];

beforeEach(() => {
  posted = [];
  assistant = createAssistant({
    storage: memoryStorage(),
    openStorage: memoryStorage(),
    post: (body: TurnBody, options: TurnOptions) => {
      posted.push(body);
      // The answer never comes: only «Stop» ends the turn.
      return new Promise<void>((_resolve, reject) => {
        options.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
      });
    },
  });
  assistant.forUser('u1');
  installAssistant(assistant);
});

afterEach(() => {
  installAssistant(undefined);
  configureAssistant(undefined);
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
});

interface ComposerOptions {
  offline?: boolean;
  voice?: object;
  locale?: 'en' | 'es';
  toolFiles?: AssistantToolFile[];
}

async function composer(options: ComposerOptions = {}) {
  configure({ ...(options.toolFiles ? { toolFiles: options.toolFiles } : {}) });
  const m = await mountAssistant(AssistantComposer, {
    locale: options.locale ?? 'es',
    props: { offline: options.offline ?? false, voice: options.voice ?? {} },
  });
  return m;
}

const box = (m: Awaited<ReturnType<typeof composer>>) => m.wrapper.get('[data-testid="assistant-input"]');

async function type(m: Awaited<ReturnType<typeof composer>>, text: string) {
  box(m).element.dispatchEvent(new CustomEvent('ionInput', { detail: { value: text } }));
  await flush();
}

function key(m: Awaited<ReturnType<typeof composer>>, fields: KeyboardEventInit) {
  const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, ...fields });
  box(m).element.dispatchEvent(event);
  return event;
}

async function attach(m: Awaited<ReturnType<typeof composer>>, ...files: File[]) {
  const input = m.wrapper.get('[data-testid="assistant-attach-input"]').element as HTMLInputElement;
  Object.defineProperty(input, 'files', { value: files, configurable: true });
  input.dispatchEvent(new Event('change'));
  for (let i = 0; i < 4; i += 1) await flush();
}

describe('AssistantComposer', () => {
  // The box needs a stable name, or no robot (nor screen reader) can write to the assistant.
  it('the box has a stable name and its placeholder, and Enter sends what was written', async () => {
    const m = await composer();
    // Ionic Vue sets these as the element's properties (the textarea inside reads them).
    const textarea = box(m).element as HTMLElement & { name?: string; placeholder?: string };
    expect([textarea.name, textarea.placeholder]).toEqual(['assistant-message', 'Escribe un mensaje…']);
    await type(m, '¿Cuánto he vendido hoy?');
    expect(key(m, {}).defaultPrevented).toBe(true);
    await flush();
    expect(posted[0].messages).toEqual([{ role: 'user', content: '¿Cuánto he vendido hoy?' }]);
    expect(assistant.state.draft).toBe('');
  });

  it('Shift+Enter is a new line; on a touch screen Enter is too, and the button sends', async () => {
    const m = await composer();
    await type(m, 'Hola');
    expect(key(m, { shiftKey: true }).defaultPrevented).toBe(false);
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(pointer: coarse)' }));
    expect(key(m, {}).defaultPrevented).toBe(false);
    expect(posted).toEqual([]);
    await m.wrapper.get('[data-testid="assistant-send"]').trigger('click');
    expect(posted).toHaveLength(1);
  });

  it('nothing to send with an empty box or without a connection', async () => {
    const empty = await composer();
    expect(empty.wrapper.get('[data-testid="assistant-send"]').attributes('disabled')).toBeDefined();
    empty.wrapper.unmount();
    const offline = await composer({ offline: true });
    await type(offline, 'Hola');
    expect(offline.wrapper.get('[data-testid="assistant-send"]').attributes('disabled')).toBeDefined();
    key(offline, {});
    expect(posted).toEqual([]);
  });

  it('while the answer comes, «Stop» instead of «Send», and it stops it', async () => {
    const m = await composer();
    await type(m, 'Hola');
    key(m, {});
    await flush();
    expect(m.wrapper.find('[data-testid="assistant-send"]').exists()).toBe(false);
    await m.wrapper.get('[data-testid="assistant-stop"]').trigger('click');
    for (let i = 0; i < 3; i += 1) await flush();
    expect(assistant.state.busy).toBe(false);
    expect(assistant.state.thread.bubbles.at(-1)?.stopped).toBe(true);
    expect(m.wrapper.find('[data-testid="assistant-send"]').exists()).toBe(true);
  });

  it('attaches what erplora.com reads, as chips that can be removed, and they go with the question', async () => {
    const m = await composer();
    await attach(m, new File(['hola'], 'notas.md', { type: '' }), new File(['%PDF'], 'carta.pdf', { type: 'application/pdf' }));
    const chips = m.wrapper.findAll('[data-testid="assistant-file"]');
    expect(chips.map((chip) => chip.text())).toEqual(['notas.md', 'carta.pdf']);
    await m.wrapper.get('[data-testid="assistant-file-remove-1"]').trigger('click');
    expect(m.wrapper.findAll('[data-testid="assistant-file"]').map((chip) => chip.text())).toEqual(['notas.md']);
    await m.wrapper.get('[data-testid="assistant-send"]').trigger('click');
    expect(posted[0].messages[0].content).toEqual([{ type: 'input_file', filename: 'notas.md', mime_type: 'text/markdown', data: 'aG9sYQ==' }]);
  });

  it('a file it cannot take is refused with its reason, and the rest stay', async () => {
    const m = await composer();
    const big = new File(['x'], 'enorme.pdf', { type: 'application/pdf' });
    Object.defineProperty(big, 'size', { value: 9 * 1024 * 1024 });
    await attach(m, new File(['x'], 'foto.heic', { type: 'image/heic' }), big, new File(['a,b'], 'datos.csv', { type: 'text/csv' }));
    expect(m.wrapper.get('[data-testid="assistant-composer-problem"]').text()).toBe(
      'foto.heic no se puede adjuntar: imágenes, PDF, Word, Excel, texto o CSV.',
    );
    expect(m.wrapper.findAll('[data-testid="assistant-file"]').map((chip) => chip.text())).toEqual(['datos.csv']);
  });

  // The Hub's copy of a business (`.blueprint.zip`): its own tool loads it, with the limit of its own screen.
  const ZIP: AssistantToolFile = { extension: '.zip', mime: 'application/zip', maxBytes: 20 * 1024 * 1024, tooLargeKey: 'host.files.tooBig' };
  const zip = (size: number, type = 'application/zip') => {
    const copy = new File(['PK'], 'copia.blueprint.zip', { type });
    Object.defineProperty(copy, 'size', { value: size });
    return copy;
  };
  const picker = (m: Awaited<ReturnType<typeof composer>>) =>
    (m.wrapper.get('[data-testid="assistant-attach-input"]').element as HTMLInputElement).accept.split(',');

  it('a zip is offered only by a host whose tools take it, and goes with the question as it is', async () => {
    const plain = await composer();
    expect(picker(plain)).not.toContain('.zip');
    plain.wrapper.unmount();
    const m = await composer({ toolFiles: [ZIP] });
    expect(picker(m)).toEqual(expect.arrayContaining(['.zip', 'application/zip', 'application/pdf']));
    // Larger than what erplora.com reads (8 MB), within what its tool takes.
    await attach(m, zip(9 * 1024 * 1024, ''));
    expect(m.wrapper.find('[data-testid="assistant-composer-problem"]').exists()).toBe(false);
    expect(m.wrapper.findAll('[data-testid="assistant-file"]').map((chip) => chip.text())).toEqual(['copia.blueprint.zip']);
    await m.wrapper.get('[data-testid="assistant-send"]').trigger('click');
    expect(posted[0].messages[0].content).toEqual([
      { type: 'input_file', filename: 'copia.blueprint.zip', mime_type: 'application/zip', data: 'UEs=' },
    ]);
  });

  it('a zip larger than its tool takes is refused in the host\'s words', async () => {
    const m = await composer({ toolFiles: [ZIP] });
    await attach(m, zip(20 * 1024 * 1024 + 1));
    expect(m.wrapper.get('[data-testid="assistant-composer-problem"]').text()).toBe('copia.blueprint.zip pasa de 20 MB.');
    expect(m.wrapper.findAll('[data-testid="assistant-file"]')).toHaveLength(0);
  });

  it('no microphone where the browser cannot recognise speech', async () => {
    const m = await composer({ voice: {} });
    expect(m.wrapper.find('[data-testid="assistant-mic"]').exists()).toBe(false);
  });

  // The microphone in the panel: voice to text by the browser itself.
  it('dictating: the words land in the box after what was written, and nothing is sent', async () => {
    const m = await composer({ voice: microphone() });
    await type(m, 'Apunta');
    const mic = m.wrapper.get('[data-testid="assistant-mic"]');
    expect(accessibleName(mic.element)).toBe('Dictar por voz');
    expect(mic.attributes('title')).toBe('Dictar por voz');
    await mic.trigger('click');
    FakeRecognition.last.listen();
    for (let i = 0; i < 3; i += 1) await flush();
    expect(accessibleName(m.wrapper.get('[data-testid="assistant-mic"]').element)).toBe('Detener la grabación');
    expect(m.wrapper.get('[data-testid="assistant-mic"]').attributes('title')).toBe('Detener la grabación');
    FakeRecognition.last.hear('dos cafés');
    await m.wrapper.get('[data-testid="assistant-mic"]').trigger('click');
    FakeRecognition.last.end();
    for (let i = 0; i < 6; i += 1) await flush();
    expect(FakeRecognition.last.stops).toBe(1);
    expect(assistant.state.draft).toBe('Apunta dos cafés');
    expect(accessibleName(m.wrapper.get('[data-testid="assistant-mic"]').element)).toBe('Dictar por voz');
    expect(posted).toEqual([]);
  });

  // A second tap while the browser still asks for the microphone must not start a second dictation.
  it('two taps while the browser asks for the microphone open one dictation, and the next tap ends it', async () => {
    const m = await composer({ voice: microphone() });
    await m.wrapper.get('[data-testid="assistant-mic"]').trigger('click');
    await m.wrapper.get('[data-testid="assistant-mic"]').trigger('click');
    await flush();
    expect(FakeRecognition.last.starts).toBe(1);
    FakeRecognition.last.listen();
    for (let i = 0; i < 3; i += 1) await flush();
    expect(accessibleName(m.wrapper.get('[data-testid="assistant-mic"]').element)).toBe('Detener la grabación');
    FakeRecognition.last.hear('dos cafés');
    await m.wrapper.get('[data-testid="assistant-mic"]').trigger('click');
    FakeRecognition.last.end();
    for (let i = 0; i < 6; i += 1) await flush();
    expect(FakeRecognition.last.starts).toBe(1);
    expect(assistant.state.draft).toBe('dos cafés');
  });

  it('a microphone refused, or a dictation nobody said anything in, says so in a line', async () => {
    const m = await composer({ voice: microphone() });
    await m.wrapper.get('[data-testid="assistant-mic"]').trigger('click');
    FakeRecognition.last.fail('not-allowed');
    FakeRecognition.last.end();
    for (let i = 0; i < 3; i += 1) await flush();
    expect(m.wrapper.get('[data-testid="assistant-composer-problem"]').text()).toBe(
      'El acceso al micrófono está denegado. Permítelo en tu navegador para dictar.',
    );
    m.wrapper.unmount();
    const silent = await composer({ voice: microphone() });
    await silent.wrapper.get('[data-testid="assistant-mic"]').trigger('click');
    FakeRecognition.last.listen();
    for (let i = 0; i < 3; i += 1) await flush();
    await silent.wrapper.get('[data-testid="assistant-mic"]').trigger('click');
    FakeRecognition.last.end();
    for (let i = 0; i < 6; i += 1) await flush();
    expect(silent.wrapper.get('[data-testid="assistant-composer-problem"]').text()).toBe(
      'No se ha oído nada. Inténtalo de nuevo más cerca del micrófono.',
    );
  });

  it('the line about a refused microphone stays until the next tap, which listens once it is allowed', async () => {
    const m = await composer({ voice: microphone() });
    await m.wrapper.get('[data-testid="assistant-mic"]').trigger('click');
    FakeRecognition.last.fail('not-allowed');
    FakeRecognition.last.end();
    for (let i = 0; i < 3; i += 1) await flush();
    expect(m.wrapper.find('[data-testid="assistant-composer-problem"]').exists()).toBe(true);
    await m.wrapper.get('[data-testid="assistant-mic"]').trigger('click');
    FakeRecognition.last.listen();
    for (let i = 0; i < 3; i += 1) await flush();
    expect(m.wrapper.find('[data-testid="assistant-composer-problem"]').exists()).toBe(false);
    expect(accessibleName(m.wrapper.get('[data-testid="assistant-mic"]').element)).toBe('Detener la grabación');
  });

  // A refusal the browser blames on its settings (a policy that forbids the microphone) is said like a denied one.
  it('a microphone a browser policy forbids says the same as a refused one', async () => {
    const m = await composer({ voice: microphone(), locale: 'en' });
    await m.wrapper.get('[data-testid="assistant-mic"]').trigger('click');
    FakeRecognition.last.fail('service-not-allowed');
    FakeRecognition.last.end();
    for (let i = 0; i < 3; i += 1) await flush();
    expect(m.wrapper.get('[data-testid="assistant-composer-problem"]').text()).toBe(
      'Microphone access is blocked. Allow it in your browser to dictate.',
    );
  });

  // The installed app (Android, Windows) has no browser bar, so a refused microphone is allowed again in the
  // device's settings; in a browser, in the browser.
  it('a microphone refused inside the installed app points to the device settings, in a browser to the browser', async () => {
    const win = window as unknown as { __TAURI__?: unknown };
    const refusal = async (locale: 'en' | 'es') => {
      const m = await composer({ voice: microphone(), locale });
      await m.wrapper.get('[data-testid="assistant-mic"]').trigger('click');
      FakeRecognition.last.fail('not-allowed');
      FakeRecognition.last.end();
      for (let i = 0; i < 3; i += 1) await flush();
      const said = m.wrapper.get('[data-testid="assistant-composer-problem"]').text();
      m.wrapper.unmount();
      return said;
    };
    win.__TAURI__ = { core: { invoke: vi.fn(async () => null) } };
    try {
      expect(await refusal('es')).toBe('El acceso al micrófono está denegado. Permítelo en los ajustes del dispositivo para dictar.');
      expect(await refusal('en')).toBe('Microphone access is blocked. Allow it in your device settings to dictate.');
    } finally {
      delete win.__TAURI__;
    }
    expect(await refusal('es')).toBe('El acceso al micrófono está denegado. Permítelo en tu navegador para dictar.');
    expect(await refusal('en')).toBe('Microphone access is blocked. Allow it in your browser to dictate.');
  });
});
