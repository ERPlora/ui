// A normal write's card for the tests of its line: what every write carries alike, then what each test says.
import type { AssistantCard, AssistantField } from '../card';

/** The card's words without a catalogue: each key says itself. */
export const KEYS = { locale: 'es', t: (key: string) => key };

/** A datum as the server sends it. */
export function datum(name: string, label: string, value: unknown, kind: AssistantField['kind'] = 'text'): AssistantField {
  return { name, label, kind, value };
}

/** A normal write of `operation` (`<app>.<entity>.<action>`) in the app called `appName`, sending `fields`; any other
 *  part of the card as `card` says. */
export function writeCard(operation: string, appName: string, fields: AssistantField[], card: Partial<AssistantCard> = {}): AssistantCard {
  const [app = '', , action = ''] = operation.split('.');
  return { operation, app, app_name: appName, action, risk: 'normal', fields, count: null, confirm_word: '', blocked: false, ...card };
}
