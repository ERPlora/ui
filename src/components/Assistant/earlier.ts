// What the assistant did earlier in the conversation, to check an answer that tells it again («he creado la etiqueta
// VIP», asked what it has done): the writes that went through, by the calls the conversation keeps of them.
import type { Thread } from './history';

/** A write that went through: what it does (`create`), what its record is called and everything it was sent and answered. */
export interface Earlier {
  action: string;
  names: string[];
  told: string;
}

const NAMES_IT = /^(?:(?:full|first|display)_)?name$|^title$/;
// A code, a date or an identifier: never what a person calls a record by.
const CODE = /^[a-z0-9_.:/-]*$|^[A-Z]{2,4}$/;
const QUOTED = /[«“"]([^«»“”"\n]+)[»”"]/g;
// On its own: never the digits of an identifier, a date or a time.
const FIGURE = /(?<![\p{L}\p{N}:.,]-?)\d+(?:[.,]\d+)*(?![\p{L}\p{N}:]|-\p{N})/gu;
const AMOUNT = /(?:[€$£]\s?)\d+(?:[.,]\d+)*|\d+(?:[.,]\d+)*(?=\s?[€$£%])/g;

const REMOVES = 'delete|remove|void|cancel|erase|drop|discard';
const EDITS = 'update|set|rename|change|move|correct|reorder';
const MAKES = 'create|add|duplicate|import|upload';
const not = (actions: string) => new RegExp(`^(?!(?:${actions})(?:_|$))`);
// What an answer says was done, and the actions that may have done it: a record created is no record changed.
const KINDS: { said: RegExp; by: RegExp }[] = [
  { said: /(?<!\p{L})(?:cread[oa]s?|dad[oa]s? de alta|created)(?!\p{L})/iu, by: not(`${EDITS}|${REMOVES}`) },
  { said: /(?<!\p{L})(?:(?:actualizad|cambiad|modificad)[oa]s?|updated|changed|modified)(?!\p{L})/iu, by: not(`${MAKES}|${REMOVES}`) },
  { said: /(?<!\p{L})(?:(?:borrad|eliminad|anulad)[oa]s?|deleted|removed|voided)(?!\p{L})/iu, by: not(`${MAKES}|${EDITS}`) },
  { said: /(?<!\p{L})(?:(?:añadid|anadid|registrad|guardad)[oa]s?|added|registered|saved)(?!\p{L})/iu, by: not(REMOVES) },
  { said: /(?<!\p{L})cobrad[oa]s?(?!\p{L})/iu, by: /charge|pay|paid|settle/ },
  { said: /(?<!\p{L})(?:cerrad[oa]s?|closed)(?!\p{L})/iu, by: not(`${MAKES}|${REMOVES}|open|start`) },
  { said: /(?<!\p{L})(?:abiert[oa]s?|opened)(?!\p{L})/iu, by: not(`${REMOVES}|close|end`) },
];

const plain = (text: string) => text.replace(/[\s*]+/g, ' ').trim().toLowerCase();

function parsed(json: string): unknown {
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}

/** Each text and number of `value`, at any depth, with the name of its datum. */
function leaves(value: unknown, key = ''): [string, string][] {
  if (typeof value === 'string' || typeof value === 'number') return [[key, String(value)]];
  if (Array.isArray(value)) return value.flatMap((item) => leaves(item, key));
  if (value === null || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([name, inner]) => leaves(inner, name));
}

/** What the record of a write is called: its own name, sent or answered, or, with none, whom or what it was for. */
function namesOf(sent: [string, string][], answer: unknown): string[] {
  const own = Object.entries(answer ?? {}).filter((entry): entry is [string, string] => typeof entry[1] === 'string');
  const named = [...sent, ...own].filter(([key]) => NAMES_IT.test(key));
  const names = named.length ? named : sent.filter(([, value]) => !CODE.test(value));
  return names.map(([, value]) => plain(value)).filter(Boolean);
}

/** The writes of `thread` that went through (`Thread.wrote`), as its conversation keeps each. */
export function earlierWrites({ conversation, wrote = [] }: Pick<Thread, 'conversation' | 'wrote'>): Earlier[] {
  const answers = new Map(conversation.map((message) => [message.tool_call_id, message.content]));
  const calls = conversation.flatMap((message) => message.tool_calls ?? []).filter((call) => wrote.includes(call.id));
  return calls.map(({ id, function: { name, arguments: json } }) => {
    const sent = leaves(parsed(json));
    const answer = parsed(String(answers.get(id) ?? ''));
    const told = [...sent, ...leaves(answer)].map(([, value]) => value).join('\n');
    return { action: name.split(/__|\./).at(-1)!.replace(/^bulk_/, ''), names: namesOf(sent, answer), told: plain(told) };
  });
}

/** `text` with `name` as whole words. */
function says(text: string, name: string): boolean {
  const at = text.indexOf(name);
  if (at < 0) return false;
  const beside = `${text.charAt(at - 1)} ${text.charAt(at + name.length)}`;
  return !/[\p{L}\p{N}]/u.test(beside) || says(text.slice(at + 1), name);
}

/** A figure as a number, however it is written («1.500,00», «3,20», «3»). */
function figure(text: string): number {
  const cents = /[.,](\d{1,2})$/.exec(text);
  const whole = (cents ? text.slice(0, cents.index) : text).replace(/\D/g, '');
  return Number(`${whole}.${cents ? cents[1] : 0}`);
}

/**
 * Whether `claim`, the part of an answer that tells a change as done, tells writes of `earlier`: each kind of change it
 * tells ran on a record it names, and what it quotes and its amounts are in what those writes were sent or answered.
 */
export function wasDone(claim: string, earlier: Earlier[]): boolean {
  const text = plain(claim);
  const named = earlier.filter((write) => write.names.some((name) => says(text, name)));
  const kinds = KINDS.filter(({ said }) => said.test(claim));
  if (kinds.length === 0 || !kinds.every(({ by }) => named.some((write) => by.test(write.action)))) return false;
  const told = named.map((write) => write.told).join('\n');
  // The model sends an amount in cents and reads it as the screens write it.
  const figures = new Set((told.match(FIGURE) ?? []).map(figure));
  const amounts = (claim.match(AMOUNT) ?? []).map((amount) => figure(amount.replace(/^\D+/, '')));
  return (
    [...claim.matchAll(QUOTED)].every(([, quoted]) => told.includes(plain(quoted))) &&
    amounts.every((amount) => figures.has(amount) || figures.has(Math.round(amount * 100)))
  );
}
