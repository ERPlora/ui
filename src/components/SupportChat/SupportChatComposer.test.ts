import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';

import { ApiError } from '../../sdk/errors';
import { createShellI18n } from '../../shell/i18n';
import { unnamedButtons } from '../../testing';
import SupportChatComposer from './SupportChatComposer.vue';
import type { SupportChatDraft, SupportChatWriting } from './types';

enableAutoUnmount(afterEach);

const MB = 1024 * 1024;
let previews: string[] = [];

beforeEach(() => {
  previews = [];
  let made = 0;
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => {
    made += 1;
    previews.push(`blob:${made}`);
    return `blob:${made}`;
  });
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation((url) => {
    previews = previews.filter((held) => held !== url);
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

type Send = (draft: SupportChatDraft) => Promise<unknown>;

function composer(send: Send = async () => undefined, props: { supportEmail?: string; locale?: string; writing?: SupportChatWriting } = {}) {
  return mount(SupportChatComposer, {
    props: { send, canSend: true, supportEmail: props.supportEmail ?? 'help@erplora.test', writing: props.writing },
    attachTo: document.body,
    global: { plugins: [createShellI18n({ locale: props.locale ?? 'es' })] },
  });
}
type Composer = ReturnType<typeof composer>;

const id = (testid: string) => `[data-testid="support-chat-${testid}"]`;
const box = (wrapper: Composer) => wrapper.get(id('input')).element as HTMLElement & { value: string; readonly: boolean; maxlength: number };
const sendDisabled = (wrapper: Composer) => (wrapper.get(id('send')).element as HTMLButtonElement).disabled;
const names = (wrapper: Composer) => wrapper.findAll(id('draft-file')).map((file) => file.get('.support-chat-composer__name').text());

async function type(wrapper: Composer, text: string) {
  box(wrapper).dispatchEvent(new CustomEvent('ionInput', { detail: { value: text } }));
  await flushPromises();
}

function file(name: string, type: string, size?: number): File {
  const made = new File(['hola'], name, { type });
  if (size !== undefined) Object.defineProperty(made, 'size', { value: size });
  return made;
}

async function attach(wrapper: Composer, ...files: File[]) {
  const picker = wrapper.get(id('attach-input'));
  Object.defineProperty(picker.element, 'files', { value: files, configurable: true });
  await picker.trigger('change');
}

async function pressSend(wrapper: Composer) {
  await wrapper.get(id('send')).trigger('click');
  await flushPromises();
}

describe('SupportChatComposer', () => {
  it('sends the text, trimmed, then empties the box, gives it the cursor and says it was sent', async () => {
    const send = vi.fn<Send>(async () => undefined);
    const wrapper = composer(send);
    const setFocus = vi.fn(async () => undefined);
    Object.assign(box(wrapper), { setFocus });
    expect(sendDisabled(wrapper)).toBe(true);
    await type(wrapper, '  Hola\n¿me ayudáis?  ');
    await pressSend(wrapper);
    expect(send.mock.calls).toEqual([[{ text: 'Hola\n¿me ayudáis?', attachments: [] }]]);
    expect(box(wrapper).value).toBe('');
    expect(setFocus).toHaveBeenCalledOnce();
    expect(wrapper.emitted('sent')).toHaveLength(1);
  });

  // Ionic keeps room for the on-screen keyboard under a box that has the cursor, and the keyboard closed on sending.
  it('on a touch screen the cursor does not go back to the box after sending', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(pointer: coarse)' }));
    const wrapper = composer();
    const setFocus = vi.fn(async () => undefined);
    Object.assign(box(wrapper), { setFocus });
    await type(wrapper, 'Hola');
    await pressSend(wrapper);
    expect([box(wrapper).value, wrapper.emitted('sent')?.length]).toEqual(['', 1]);
    expect(setFocus).not.toHaveBeenCalled();
  });

  it('blank lines are no message, and a text stops at 10,000 characters', async () => {
    const wrapper = composer();
    await type(wrapper, ' \n ');
    expect(sendDisabled(wrapper)).toBe(true);
    expect(box(wrapper).maxlength).toBe(10_000);
  });

  it('any file goes with the message, in base64, also without a text', async () => {
    const send = vi.fn<Send>(async () => undefined);
    const wrapper = composer(send);
    expect((wrapper.get(id('attach-input')).element as HTMLInputElement).accept).toBe('');
    await attach(wrapper, file('ticket.png', 'image/png'), file('datos.raro', ''));
    await pressSend(wrapper);
    expect(send.mock.calls).toEqual([
      [
        {
          text: '',
          attachments: [
            { name: 'ticket.png', content_type: 'image/png', data: 'aG9sYQ==' },
            { name: 'datos.raro', content_type: 'application/octet-stream', data: 'aG9sYQ==' },
          ],
        },
      ],
    ]);
    expect(names(wrapper)).toEqual([]);
    expect(previews).toEqual([]);
  });

  it('shows what is attached before it goes: the picture, the video or the file with its size', async () => {
    const wrapper = composer();
    await attach(wrapper, file('a.png', 'image/png'), file('b.mp4', 'video/mp4'), file('c.pdf', 'application/pdf', 1536));
    expect(names(wrapper)).toEqual(['a.png', 'b.mp4', 'c.pdf']);
    const [image, video, other] = wrapper.findAll(id('draft-file'));
    expect(image.get('img').attributes()).toMatchObject({ src: 'blob:1', alt: '' });
    expect(video.get('video').attributes('src')).toBe('blob:2');
    expect(other.find('img, video').exists()).toBe(false);
    expect(other.text().replace(/\s/g, ' ')).toContain('1,5 kB');
    expect(previews).toEqual(['blob:1', 'blob:2']);
  });

  it('a file is removed with its own button, of only an icon, and the cursor goes back to the box', async () => {
    const wrapper = composer();
    const setFocus = vi.fn(async () => undefined);
    Object.assign(box(wrapper), { setFocus });
    await attach(wrapper, file('a.png', 'image/png'), file('b.png', 'image/png'));
    const remove = wrapper.findAll(id('draft-remove'))[0];
    expect([remove.text(), remove.attributes('aria-label'), remove.attributes('title')]).toEqual(['', 'Quitar a.png', 'Quitar a.png']);
    expect(unnamedButtons(wrapper.element)).toEqual([]);
    await remove.trigger('click');
    expect(names(wrapper)).toEqual(['b.png']);
    expect(previews).toEqual(['blob:2']);
    expect(setFocus).toHaveBeenCalledOnce();
  });

  it('says a limit before sending, and what fits stays', async () => {
    const wrapper = composer();
    await attach(wrapper, file('video.mov', 'video/quicktime', 21 * MB), file('a.png', 'image/png'));
    expect(wrapper.get(id('limit')).text().replace(/\s/g, ' ')).toBe(
      'Los archivos de un mensaje admiten hasta 20 MB en total. video.mov no se ha adjuntado.',
    );
    expect(names(wrapper)).toEqual(['a.png']);
    await attach(wrapper, ...[1, 2, 3, 4, 5].map((n) => file(`${n}.png`, 'image/png')));
    expect(wrapper.get(id('limit')).text()).toBe('Un mensaje admite hasta 5 archivos. 5.png no se ha adjuntado.');
    expect(names(wrapper)).toEqual(['a.png', '1.png', '2.png', '3.png', '4.png']);
    await wrapper.findAll(id('draft-remove'))[0].trigger('click');
    expect(wrapper.find(id('limit')).exists()).toBe(false);
  });

  it('while it sends, what is written stays locked and is not sent twice', async () => {
    let arrive: () => void = () => undefined;
    const send = vi.fn<Send>(() => new Promise<void>((resolve) => (arrive = resolve)));
    const wrapper = composer(send);
    await type(wrapper, 'Hola');
    await attach(wrapper, file('a.png', 'image/png'));
    await pressSend(wrapper);
    expect([box(wrapper).value, box(wrapper).readonly, sendDisabled(wrapper)]).toEqual(['Hola', true, true]);
    expect(wrapper.get(id('send')).attributes('aria-label')).toBe('Enviando…');
    expect((wrapper.get(id('draft-remove')).element as HTMLButtonElement).disabled).toBe(true);
    await pressSend(wrapper);
    expect(send).toHaveBeenCalledOnce();
    arrive();
    await flushPromises();
    expect([box(wrapper).value, box(wrapper).readonly]).toEqual(['', false]);
  });

  it('a refusal says the server’s reason and the address of support, and loses nothing', async () => {
    const answers = [new ApiError(429, 'support.too_many', 'Has enviado demasiados mensajes. Espera un poco.'), null];
    const send = vi.fn<Send>(async () => {
      const refusal = answers.shift();
      if (refusal) throw refusal;
    });
    const wrapper = composer(send);
    await type(wrapper, 'Hola');
    await attach(wrapper, file('a.png', 'image/png'));
    await pressSend(wrapper);
    const notice = wrapper.get(id('send-failed')).text();
    expect(notice).toContain('Has enviado demasiados mensajes. Espera un poco.');
    expect(notice).toContain('Si sigue fallando, escríbenos a help@erplora.test.');
    expect([box(wrapper).value, names(wrapper), box(wrapper).readonly]).toEqual(['Hola', ['a.png'], false]);
    expect(wrapper.emitted('sent')).toBeUndefined();

    await pressSend(wrapper);
    expect(send.mock.calls[1]).toEqual(send.mock.calls[0]);
    expect(wrapper.find(id('send-failed')).exists()).toBe(false);
  });

  it('a message the page holds back stays in the box, with nothing said above it', async () => {
    const send = vi.fn<Send>(async () => false);
    const wrapper = composer(send);
    await type(wrapper, 'Hola');
    await attach(wrapper, file('a.png', 'image/png'));
    await pressSend(wrapper);
    expect(send).toHaveBeenCalledOnce();
    expect([box(wrapper).value, names(wrapper), box(wrapper).readonly]).toEqual(['Hola', ['a.png'], false]);
    expect(wrapper.find(id('send-failed')).exists()).toBe(false);
    expect(wrapper.emitted('sent')).toBeUndefined();
  });

  it('a reason that already says the address of support does not say it twice', async () => {
    const reason = 'No hemos podido enviar tu mensaje. Escríbenos directamente a help@erplora.test.';
    const wrapper = composer(async () => {
      throw new ApiError(503, 'base.support_message_not_sent', reason);
    });
    await type(wrapper, 'Hola');
    await pressSend(wrapper);
    expect(wrapper.get(id('send-failed')).text()).toBe(reason);
  });

  it('a failure that is no answer of the server says the message did not leave, and is logged', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const wrapper = composer(async () => {
      throw new TypeError('x is not a function');
    }, { supportEmail: '' });
    await type(wrapper, 'Hola');
    await pressSend(wrapper);
    expect(wrapper.get(id('send-failed')).text()).toBe(
      'No se ha podido enviar el mensaje. Lo que has escrito sigue aquí: inténtalo de nuevo.',
    );
    expect(logged).toHaveBeenCalledOnce();
    expect(box(wrapper).value).toBe('Hola');
  });

  // A file picked from the cloud, or moved since, can no longer be read when it goes.
  it('a file that cannot be read is named, and nothing is sent without it', async () => {
    const send = vi.fn<Send>(async () => undefined);
    const wrapper = composer(send);
    const gone = file('foto.png', 'image/png');
    gone.arrayBuffer = async () => Promise.reject(new DOMException('gone', 'NotReadableError'));
    await type(wrapper, 'Hola');
    await attach(wrapper, gone);
    await pressSend(wrapper);
    expect(send).not.toHaveBeenCalled();
    expect(wrapper.get(id('send-failed')).text()).toBe('No se ha podido leer foto.png. Quítalo y adjúntalo otra vez.');
    expect([box(wrapper).value, names(wrapper)]).toEqual(['Hola', ['foto.png']]);
  });

  it('leaving the page frees the previews', async () => {
    const wrapper = composer();
    await attach(wrapper, file('a.png', 'image/png'));
    wrapper.unmount();
    expect(previews).toEqual([]);
  });
});

describe('SupportChatComposer, with what is written kept by the page', () => {
  const kept = () => reactive<SupportChatWriting>({ text: '', files: [], sending: false });

  it('writes in it, and a new box over it gives back the text and the files, with their previews', async () => {
    const writing = kept();
    const first = composer(undefined, { writing });
    await type(first, 'Hola');
    await attach(first, file('a.png', 'image/png'), file('b.pdf', 'application/pdf'));
    expect([writing.text, writing.files.map(({ name }) => name)]).toEqual(['Hola', ['a.png', 'b.pdf']]);
    first.unmount();
    expect(previews).toEqual([]);

    const again = composer(undefined, { writing });
    expect([box(again).value, names(again), sendDisabled(again)]).toEqual(['Hola', ['a.png', 'b.pdf'], false]);
    expect(again.get('.support-chat-composer__preview img').attributes('src')).toBe(previews[0]);
    await again.findAll(id('draft-remove'))[0].trigger('click');
    expect([writing.files.map(({ name }) => name), previews]).toEqual([['b.pdf'], []]);
  });

  it('a message on its way when the box goes is emptied from it once kept, and a new box does not send it twice', async () => {
    let arrive: () => void = () => undefined;
    const send = vi.fn<Send>(() => new Promise<void>((resolve) => (arrive = resolve)));
    const writing = kept();
    const first = composer(send, { writing });
    await type(first, 'Hola');
    await pressSend(first);
    first.unmount();

    const again = composer(send, { writing });
    expect([box(again).value, box(again).readonly, sendDisabled(again)]).toEqual(['Hola', true, true]);
    await pressSend(again);
    expect(send).toHaveBeenCalledOnce();
    arrive();
    await flushPromises();
    expect(writing).toEqual({ text: '', files: [], sending: false });
    expect([box(again).value, box(again).readonly]).toEqual(['', false]);
  });

  it('a refusal once the box is gone leaves what was written in it, to send again', async () => {
    let refuse: (reason: ApiError) => void = () => undefined;
    const writing = kept();
    const first = composer(() => new Promise((_, reject) => (refuse = reject)), { writing });
    await type(first, 'Hola');
    await pressSend(first);
    first.unmount();
    refuse(new ApiError(429, 'support.too_many', 'Espera un poco.'));
    await flushPromises();
    expect(writing).toEqual({ text: 'Hola', files: [], sending: false });
  });
});
