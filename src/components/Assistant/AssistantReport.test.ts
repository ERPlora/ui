import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { LiveClient } from '../../sdk/live-client';
import { ionModalStubOf } from '../FormModal/__tests__/ionModalStub';
import { toastSuccess } from '../../shell/toast';
import { configure, flush, mountAssistant } from './__tests__/mount-assistant';
import AssistantReport from './AssistantReport.vue';
import { type AssistantReportInput, configureAssistant } from './config';
import type { Bubble } from './history';

vi.mock('../../shell/toast', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../shell/toast')>()),
  toastSuccess: vi.fn(() => 'toast-id'),
}));
vi.mock('@ionic/vue', async (importOriginal) => {
  const { IonModalStub } = await import('../FormModal/__tests__/ionModalStub');
  return { ...(await importOriginal<typeof import('@ionic/vue')>()), IonModal: IonModalStub };
});

const ANSWER: Bubble = {
  id: '01JASSIST0000000000000000A',
  role: 'assistant',
  text: 'Hoy has vendido 120 €.',
  files: [],
  notices: [],
  done: true,
  question: '¿Cuánto he vendido hoy?',
};

/** Mounts the dialog with the host's sending: `answer` is what it gives back — a refusal rejects. */
async function report(answer: () => Promise<unknown>, bubble: Bubble | null = ANSWER) {
  const sent: AssistantReportInput[] = [];
  const send = vi.fn(async (_client: LiveClient, input: AssistantReportInput) => {
    sent.push(input);
    return answer();
  });
  configure({ report: send });
  const m = await mountAssistant(AssistantReport, { locale: 'es', props: { bubble } });
  await flush();
  return { ...m, sent, send };
}

const SENT = async () => ({ sent: true, duplicate: false });

const field = (testid: string) => document.querySelector<HTMLElement & { value?: unknown }>(`[data-testid="${testid}"]`);

function choose(reason: string): void {
  const group = field('assistant-report-reason')!;
  group.dispatchEvent(new CustomEvent('ionChange', { detail: { value: reason } }));
}

function write(comment: string): void {
  field('assistant-report-comment')!.dispatchEvent(new CustomEvent('ionInput', { detail: { value: comment } }));
}

async function settle(): Promise<void> {
  for (let i = 0; i < 4; i += 1) {
    await flush();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

const confirmText = (part: string) => document.querySelector(`.ep-confirm-dialog ${part}`)?.textContent?.trim();

async function send(): Promise<void> {
  field('assistant-report-dialog-submit')!.click();
  for (let i = 0; i < 3; i += 1) await flush();
}

beforeEach(() => {
  vi.mocked(toastSuccess).mockClear();
});

afterEach(() => {
  configureAssistant(undefined);
  document.body.innerHTML = '';
});

describe('AssistantReport', () => {
  it('asks what is wrong, in the person’s language, with the four reasons', async () => {
    await report(SENT);
    const text = field('assistant-report-dialog')!.textContent ?? '';
    expect(text).toContain('Denunciar esta respuesta');
    expect(text).toContain('¿Qué le pasa?');
    for (const reason of ['Es incorrecta', 'Es dañina u ofensiva', 'No hace lo que pedí', 'Otra cosa']) {
      expect(text).toContain(reason);
    }
  });

  it('sends the answer, its question, the reason and the comment, then thanks and closes', async () => {
    const m = await report(SENT);
    choose('harmful');
    write('  Un insulto  ');
    await flush();
    await send();
    expect(m.sent).toEqual([
      {
        message_id: ANSWER.id,
        reason: 'harmful',
        comment: 'Un insulto',
        question: '¿Cuánto he vendido hoy?',
        answer: 'Hoy has vendido 120 €.',
      },
    ]);
    expect(m.send).toHaveBeenCalledWith(m.client, m.sent[0]);
    expect(toastSuccess).toHaveBeenCalledWith('Gracias, hemos recibido tu denuncia.');
    expect(m.wrapper.emitted('close')).toHaveLength(1);
  });

  // erplora.com does not mail support the text of an answer that brought pages of the web (Brave's terms).
  it.each([true, false])('says whether the answer came from the web, as its bubble knows it (web: %s)', async (web) => {
    const m = await report(SENT, { ...ANSWER, web });
    await send();
    expect(m.sent[0].web).toBe(web);
  });

  it('an answer that does not know (a thread kept before the mark) says nothing of it: erplora.com then plays safe', async () => {
    const m = await report(SENT);
    await send();
    expect(m.sent).toHaveLength(1);
    expect(m.sent[0]).not.toHaveProperty('web');
  });

  it('without a reason picked, it is «It is wrong»', async () => {
    const m = await report(SENT);
    await send();
    expect(m.sent[0].reason).toBe('incorrect');
    expect(m.sent[0]).not.toHaveProperty('comment');
  });

  it('a refusal stays in the dialog with its sentence, and nothing closes', async () => {
    const m = await report(async () => Promise.reject(new Error('down')));
    choose('other');
    await send();
    expect(field('assistant-report-dialog-error')?.textContent).toContain('No se pudo enviar la denuncia. Inténtalo de nuevo.');
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(m.wrapper.emitted('close')).toBeUndefined();
  });

  it('with a reason chosen or a comment written, a tap outside asks «¿Descartar los cambios?»; «Seguir editando» keeps them', async () => {
    const m = await report(SENT);
    choose('other');
    write('No cuadra con la caja');
    await flush();
    void ionModalStubOf(field('assistant-report-dialog')).tapBackdrop();
    await settle();
    expect(confirmText('.ep-form-modal__title')).toBe('¿Descartar los cambios?');
    expect(document.querySelector('.ep-confirm-dialog')?.textContent).toContain('Lo que has escrito en esta ventana no se ha guardado.');
    document.querySelector<HTMLElement>('.ep-confirm-dialog .ep-form-modal__cancel')!.click();
    await settle();
    expect(m.wrapper.emitted('close')).toBeUndefined();
    expect(field('assistant-report-comment')?.value).toBe('No cuadra con la caja');
    expect(field('assistant-report-reason')?.value).toBe('other');

    void ionModalStubOf(field('assistant-report-dialog')).tapBackdrop();
    await settle();
    document.querySelector<HTMLElement>('.ep-confirm-dialog .ep-form-modal__submit')!.click();
    await settle();
    expect(m.wrapper.emitted('close')).toHaveLength(1);
    expect(m.sent).toEqual([]);
  });

  it('a comment alone, with the reason as it opened, asks too', async () => {
    await report(SENT);
    write('Raro');
    await flush();
    void ionModalStubOf(field('assistant-report-dialog')).tapBackdrop();
    await settle();
    expect(confirmText('.ep-form-modal__title')).toBe('¿Descartar los cambios?');
  });

  it('as it opened, a tap outside closes it at once', async () => {
    const m = await report(SENT);
    void ionModalStubOf(field('assistant-report-dialog')).tapBackdrop();
    await settle();
    expect(confirmText('.ep-form-modal__title')).toBeUndefined();
    expect(m.wrapper.emitted('close')).toHaveLength(1);
  });

  it('closed when there is nothing to report', async () => {
    await report(SENT, null);
    expect(field('assistant-report-dialog-submit')).toBeNull();
  });
});
