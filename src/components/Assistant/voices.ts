// The languages the assistant reads its answers aloud in, with the region each device reads them in.

export type AssistantLanguage = 'es' | 'en';

/** The voices' language for the screen's locale (`es`, `es-ES`): English for any locale without voices of its own. */
export function languageOf(locale: string): AssistantLanguage {
  return locale.toLowerCase().split(/[-_]/)[0] === 'es' ? 'es' : 'en';
}
