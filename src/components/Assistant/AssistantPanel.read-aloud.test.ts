import { afterEach, beforeEach, describe, expect, it, type Mock, type MockInstance, vi } from 'vitest';

import { answer, assistant, panel, script, setUpPanel, tearDownPanel } from './__tests__/assistant-panel';
import { flush } from './__tests__/mount-assistant';
import type { AssistantConfig } from './config';
import { TTS_AVAILABLE_COMMAND, TTS_SPEAK_COMMAND, TTS_STOP_COMMAND } from './nativeVoice';

vi.mock('@ionic/vue', async (importOriginal) => {
  const { IonModalStub } = await import('../FormModal/__tests__/ionModalStub');
  return { ...(await importOriginal<typeof import('@ionic/vue')>()), IonModal: IonModalStub };
});

beforeEach(setUpPanel);
afterEach(tearDownPanel);

describe('AssistantPanel', () => {
  describe('«Read aloud» under an answer: the device’s voice, unless the host turns it off (ui#66)', () => {
    /** A device that can read aloud: its voice (with a Spanish voice of Spain's and one of Mexico's) and what it reads. */
    function deviceVoice() {
      const voice = {
        speak: vi.fn(),
        cancel: vi.fn(),
        getVoices: () => [
          { name: 'Paulina', lang: 'es-MX' },
          { name: 'Google español', lang: 'es-ES' },
        ],
      };
      vi.stubGlobal('speechSynthesis', voice);
      vi.stubGlobal(
        'SpeechSynthesisUtterance',
        class {
          lang = '';
          voice: unknown = null;
          onend: (() => void) | null = null;
          onerror: (() => void) | null = null;
          constructor(public text: string) {}
        },
      );
      return voice;
    }

    async function answered(config?: Partial<AssistantConfig>) {
      script.push(answer('Hoy has vendido 120 €.'));
      const m = await panel({ config });
      await assistant.ask('¿Cuánto he vendido?');
      await flush();
      expect(m.wrapper.get('[data-testid="assistant-answer"]').text()).toContain('Hoy has vendido 120 €.');
      return m;
    }

    it('a host that says nothing of it: offered when the device can read, and it reads the answer in its best voice', async () => {
      const voice = deviceVoice();
      const m = await answered();
      await m.wrapper.get('[data-testid="assistant-listen"]').trigger('click');
      await flush();
      expect(voice.speak).toHaveBeenCalledTimes(1);
      expect(voice.speak.mock.calls[0][0]).toMatchObject({
        text: 'Hoy has vendido 120 €.',
        lang: 'es-ES',
        voice: { name: 'Google español' },
      });
    });

    it('a host that turns it off (`readAloud: false`): no «Read aloud», and the device’s voice is never touched', async () => {
      const voice = deviceVoice();
      const m = await answered({ readAloud: false });
      expect(m.wrapper.find('[data-testid="assistant-listen"]').exists()).toBe(false);
      m.wrapper.unmount();
      expect(voice.speak).not.toHaveBeenCalled();
      expect(voice.cancel).not.toHaveBeenCalled();
    });

    it.each(['speechSynthesis', 'SpeechSynthesisUtterance'])(
      'a device that cannot read (no %s): no «Read aloud», even when the host asks for it',
      async (missing) => {
        deviceVoice();
        vi.stubGlobal(missing, undefined);
        const m = await answered({ readAloud: true });
        expect(m.wrapper.find('[data-testid="assistant-listen"]').exists()).toBe(false);
      },
    );

    describe('in the installed app, in the system’s voice', () => {
      type TauriWindow = { __TAURI__?: unknown };
      /** What the app has a voice for, and its readings, left to end by hand. */
      let voices: Record<string, boolean>;
      let readings: { resolve: (value: unknown) => void; reject: (error: unknown) => void }[];
      let invoke: Mock<(command: string, args?: Record<string, unknown>) => Promise<unknown>>;
      let warn: MockInstance<typeof console.warn>;

      beforeEach(() => {
        voices = { 'es-ES': true, 'en-US': true };
        readings = [];
        invoke = vi.fn(async (command: string, args?: Record<string, unknown>) => {
          if (command === TTS_AVAILABLE_COMMAND) return { available: voices[String(args?.language)] === true };
          if (command === TTS_SPEAK_COMMAND) return new Promise((resolve, reject) => readings.push({ resolve, reject }));
          if (command === TTS_STOP_COMMAND) readings.splice(0).forEach((reading) => reading.resolve(null));
          return null;
        });
        (window as TauriWindow).__TAURI__ = { core: { invoke } };
        // The Android webview: no `speechSynthesis`.
        vi.stubGlobal('speechSynthesis', undefined);
        warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      });

      afterEach(() => {
        delete (window as TauriWindow).__TAURI__;
        warn.mockRestore();
      });

      const listenButton = (m: Awaited<ReturnType<typeof answered>>) => m.wrapper.get('[data-testid="assistant-listen"]');
      const commands = () => invoke.mock.calls.map(([command]) => command);

      it('the Android app, whose webview cannot read: «Read aloud» reads the answer in the system’s voice', async () => {
        const m = await answered();
        await listenButton(m).trigger('click');
        await flush();
        expect(invoke).toHaveBeenCalledWith(TTS_SPEAK_COMMAND, { text: 'Hoy has vendido 120 €.', language: 'es-ES' });
        expect(listenButton(m).attributes('aria-pressed')).toBe('true');
        readings[0].resolve(null);
        await flush();
        expect(listenButton(m).attributes('aria-pressed')).toBe('false');
      });

      it('pressed again while it reads: the system’s voice stops', async () => {
        const m = await answered();
        await listenButton(m).trigger('click');
        await flush();
        await listenButton(m).trigger('click');
        await flush();
        expect(commands()).toContain(TTS_STOP_COMMAND);
        expect(listenButton(m).attributes('aria-pressed')).toBe('false');
      });

      it('the system’s voice fails: said under the answer, never silent', async () => {
        const m = await answered();
        await listenButton(m).trigger('click');
        await flush();
        readings[0].reject('tts_failed');
        await flush();
        expect(m.wrapper.get('[data-testid="assistant-listen-failed"]').text()).toBe(
          'No se ha podido leer la respuesta en voz alta. Inténtalo de nuevo.',
        );
      });

      it('an app with no voice for the language: no «Read aloud»', async () => {
        voices = {};
        const m = await answered();
        expect(m.wrapper.find('[data-testid="assistant-listen"]').exists()).toBe(false);
      });

      it('the app is asked nothing while the panel is closed: its voice is not woken for a panel nobody opened', async () => {
        await panel({ open: false });
        await flush();
        expect(invoke).not.toHaveBeenCalled();
        assistant.setOpen(true);
        for (let i = 0; i < 3; i += 1) await flush();
        expect(invoke).toHaveBeenCalledWith(TTS_AVAILABLE_COMMAND, { language: 'es-ES' });
      });

      it('the Windows app (its webview reads with Windows’ voices): the browser’s voice reads, the app having none', async () => {
        voices = {};
        const voice = deviceVoice();
        const m = await answered();
        await listenButton(m).trigger('click');
        await flush();
        expect(voice.speak).toHaveBeenCalledTimes(1);
        expect(commands()).not.toContain(TTS_SPEAK_COMMAND);
      });

      it('the panel offers no voice to choose: the device reads in its own', async () => {
        const m = await answered();
        expect(m.wrapper.find('[data-testid="assistant-voice"]').exists()).toBe(false);
      });
    });

    it('a host that turns «Read aloud» off: no «Read aloud»', async () => {
      deviceVoice();
      const m = await answered({ readAloud: false });
      expect(m.wrapper.find('[data-testid="assistant-listen"]').exists()).toBe(false);
      expect(m.wrapper.find('[data-testid="assistant-voice"]').exists()).toBe(false);
    });
  });
});
