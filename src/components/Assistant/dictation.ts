// One dictation for every screen that dictates: the assistant's composer, an app's key that opens the assistant by
// dictating and a screen's own box (the Hub's reports notebook). The browser's own speech recognition does it: where the
// browser has none, and inside the installed app, the screen offers no dictation. While the browser asks for the
// microphone another tap starts no second dictation, and offline a tap listens to nothing, because the browser hears
// over the internet. Each sentence lands in the box as the browser understands it (the assistant's, after what was
// written, unless the screen has its own) and is never sent by itself: the person reads what was understood and sends
// it. Leaving the screen ends a dictation, one the browser was still starting too.
import { computed, type MaybeRefOrGetter, type Ref, onBeforeUnmount, ref, type ShallowRef, shallowRef, toValue } from 'vue';
import { useI18n } from 'vue-i18n';

import { DEVICE_LANGS } from './deviceVoice';
import { browserVoice, canDictate, finalWordsOf, type SpeechRecognitionLike, type VoiceEnv } from './input';
import { type Assistant, useAssistant } from './state';
import { languageOf } from './voices';

/** A dictation ends by itself after this, and what was said is already in the box. */
export const MAX_DICTATION_MS = 120_000;

/** Why a dictation did not land; the chat's catalogue says each as `assistant.voice.<problem>`. */
export type DictationProblem = 'denied' | 'empty' | 'failed' | 'offline';

/** The browser's errors that mean the microphone was not allowed. */
const REFUSED = new Set(['not-allowed', 'service-not-allowed']);

export interface DictationOptions {
  /** The browser's speech recognition; the browser's own when not given. */
  voice?: MaybeRefOrGetter<VoiceEnv>;
  onProblem?: (problem: DictationProblem) => void;
  /** Where the words heard land; the assistant's box when not given. */
  into?: (words: string) => void;
}

/** The screen's dictation while it lasts. */
interface DictationState {
  /** The browser is listening to it. */
  current: ShallowRef<SpeechRecognitionLike | null>;
  /** The browser is still asking for the microphone. */
  starting: Ref<boolean>;
  /** Grows each time a dictation is thrown away; what that one says from then on is dropped. */
  generation: number;
  timer: ReturnType<typeof setTimeout> | null;
}

/** What the screen gives a dictation and does with what it hears. */
interface DictationHost {
  voice(): VoiceEnv;
  language(): string;
  words(words: string): void;
  problem(problem: DictationProblem): void;
}

/** One dictation, from the tap that starts it to the browser letting go. */
interface BegunDictation {
  recognition: SpeechRecognitionLike;
  /** The state's generation when it started. */
  mine: number;
  heard: boolean;
  /** Its problem was already said: the end of the dictation says nothing more. */
  settled: boolean;
}

/** The problem a browser error is said as, before any word was heard. */
function problemOf(error: string | undefined): DictationProblem {
  if (error === 'no-speech') return 'empty';
  if (REFUSED.has(error ?? '')) return 'denied';
  console.error('assistant: dictation failed', error);
  return 'failed';
}

/** The browser stopped listening: nobody said anything and nothing was said yet is an empty dictation. */
function ended(dictation: BegunDictation, state: DictationState, host: DictationHost): void {
  if (state.timer) clearTimeout(state.timer);
  state.timer = null;
  state.starting.value = false;
  if (state.current.value === dictation.recognition) state.current.value = null;
  if (dictation.mine === state.generation && !dictation.heard && !dictation.settled) host.problem('empty');
}

function follow(dictation: BegunDictation, state: DictationState, host: DictationHost): void {
  const { recognition } = dictation;
  const thrownAway = () => dictation.mine !== state.generation;
  recognition.onresult = (event) => {
    const words = finalWordsOf(event);
    if (thrownAway() || !words) return;
    dictation.heard = true;
    host.words(words);
  };
  recognition.onerror = (event) => {
    // After words were heard they stay in the box: a failure then has nothing to add.
    if (thrownAway() || dictation.heard || event.error === 'aborted') return;
    dictation.settled = true;
    host.problem(problemOf(event.error));
  };
  recognition.onend = () => ended(dictation, state, host);
}

function startDictation(state: DictationState, host: DictationHost): void {
  const Recognizer = host.voice().SpeechRecognition;
  if (!Recognizer) return;
  const dictation: BegunDictation = { recognition: new Recognizer(), mine: state.generation, heard: false, settled: false };
  const { recognition } = dictation;
  recognition.lang = host.language();
  // It goes on until a tap stops it or nobody talks for a while.
  recognition.continuous = true;
  recognition.interimResults = false;
  recognition.onstart = () => {
    if (dictation.mine !== state.generation) return recognition.abort();
    state.starting.value = false;
    state.current.value = recognition;
    state.timer = setTimeout(() => recognition.stop(), MAX_DICTATION_MS);
  };
  follow(dictation, state, host);
  state.starting.value = true;
  try {
    recognition.start();
  } catch (error) {
    console.error('assistant: dictation failed', error);
    state.starting.value = false;
    host.problem('failed');
  }
}

/** Ends the dictation now; what it says from then on is dropped, because the screen moved on. */
function throwAway(state: DictationState): void {
  state.generation += 1;
  state.starting.value = false;
  if (state.timer) clearTimeout(state.timer);
  state.timer = null;
  const listening = state.current.value;
  state.current.value = null;
  listening?.abort();
}

/** The assistant's box: the words after what was written, and its panel open to read them. */
function intoTheAssistant(assistant: Assistant): (words: string) => void {
  return (words) => {
    const before = assistant.state.draft.trimEnd();
    assistant.state.draft = before ? `${before} ${words}` : words;
    assistant.setOpen(true);
  };
}

/** Called from `setup()`: the dictation of that screen, ended when it unmounts. */
export function useDictation(options: DictationOptions = {}) {
  const { locale } = useI18n({ useScope: 'global' });
  const into = options.into ?? intoTheAssistant(useAssistant());
  const fallback = options.voice === undefined ? browserVoice() : undefined;
  const voice = (): VoiceEnv => fallback ?? toValue(options.voice) ?? {};
  const state: DictationState = {
    current: shallowRef(null),
    starting: ref(false),
    generation: 0,
    timer: null,
  };
  const host: DictationHost = {
    voice,
    language: () => DEVICE_LANGS[languageOf(locale.value)],
    words: into,
    problem: (problem) => options.onProblem?.(problem),
  };
  const available = computed(() => canDictate(voice()));
  const recording = computed(() => state.current.value !== null);

  /** A tap: starts listening, or stops and keeps what was heard. */
  function toggle(): void {
    if (state.starting.value) return;
    if (globalThis.navigator?.onLine === false) {
      throwAway(state);
      return host.problem('offline');
    }
    const listening = state.current.value;
    if (listening) return listening.stop();
    startDictation(state, host);
  }

  function cancel(): void {
    throwAway(state);
  }

  onBeforeUnmount(cancel);

  return { available, recording, starting: state.starting, toggle, cancel };
}

export type Dictation = ReturnType<typeof useDictation>;
