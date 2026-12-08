import { computed, onBeforeUnmount, ref, watch, type Ref } from 'vue';
import { useI18n } from 'vue-i18n';

import { nativeBridge } from '../../shell/native-bridge';
import { assistantConfig } from './config';
import { createDeviceReader, deviceEnv } from './deviceVoice';
import type { Bubble } from './history';
import { parseMarkdown, spokenText } from './markdown';
import { createDeviceVoice, type DeviceVoice } from './nativeVoice';
import { type AssistantLanguage, languageOf } from './voices';

/** The device's voice that reads the answers: none when the host turns «Read aloud» off or nothing on the device can read. */
function deviceReaderOf(config: ReturnType<typeof assistantConfig>): DeviceVoice | null {
  if (config.readAloud === false) return null;
  const speech = deviceEnv();
  return createDeviceVoice({ invoke: nativeBridge()?.invoke ?? null, browser: speech ? createDeviceReader(speech) : null });
}

/** Whether the device reads the screen's language aloud: at once with the browser's voice; with only the app's, once it
 *  says so for the language, which it is asked when the panel opens. */
function useDeviceReads(deviceReader: DeviceVoice, open: () => boolean, language: Ref<AssistantLanguage>) {
  const deviceReads = ref(deviceReader.browser);
  watch(
    [open, language],
    ([isOpen, current]) => {
      if (!isOpen || deviceReader.browser) return;
      void deviceReader.canRead(current).then((reads) => {
        if (language.value === current) deviceReads.value = reads;
      });
    },
    { immediate: true },
  );
  return deviceReads;
}

/** «Read aloud» under the assistant's answers, in the device's own voice: one answer read at a time, stopped when the
 *  screen changes language or the panel goes away. `open` says whether the panel is open; `nameOf` names a screen a link
 *  of the answer goes to. */
export function useReadAloud({ open, nameOf }: { open: () => boolean; nameOf: (path: string) => string | undefined }) {
  const config = assistantConfig();
  const { locale } = useI18n({ useScope: 'global' });
  const deviceReader = deviceReaderOf(config);
  const language = computed(() => languageOf(locale.value));
  const deviceReads = deviceReader ? useDeviceReads(deviceReader, open, language) : ref(false);
  const speaking = ref<string | null>(null);
  /** The answer whose «Read aloud» failed: said under it until the next. */
  const failedRead = ref<string | null>(null);
  const canSpeak = computed(() => deviceReader !== null && deviceReads.value);

  watch(language, () => {
    // A new language: what was being read in the old one stops.
    if (speaking.value) {
      deviceReader?.cancel();
      speaking.value = null;
    }
  });

  function listen(bubble: Bubble): void {
    if (!deviceReader) return;
    failedRead.value = null;
    if (speaking.value === bubble.id) {
      deviceReader.cancel();
      speaking.value = null;
      return;
    }
    speaking.value = bubble.id;
    deviceReader.read(spokenText(parseMarkdown(bubble.text), nameOf), language.value).done.then(
      () => {
        if (speaking.value === bubble.id) speaking.value = null;
      },
      (error: unknown) => {
        console.warn('assistant: the answer could not be read aloud', error);
        if (speaking.value !== bubble.id) return;
        speaking.value = null;
        failedRead.value = bubble.id;
      },
    );
  }

  onBeforeUnmount(() => {
    if (speaking.value) deviceReader?.cancel();
  });

  return { canSpeak, speaking, failedRead, listen };
}
