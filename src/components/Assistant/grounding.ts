// What the assistant says, checked against what really ran: the panel never trusts what an answer says of itself.
// Four notices, painted outside the bubble and never written by the model:
// - `claimed_change`: the answer says the assistant changed something in this turn and no write of the turn went
//   through, nor any tool of the open page. A claim is the assistant speaking of what it did, a change reported as done, or how things stay when the
//   answer says it is done; an instruction, a supposition, how things work, a denial in the same clause, what a named
//   source says, a change reported in a relative clause, which tells how a record is, and how a turn that only read
//   found a record («ya está creado») claim nothing; nor does a change reported with no one saying who made it, in an
//   answer that says it changed nothing after a turn that tried no write. When a write was tried and did not go
//   through, a headline in the participle and what the person should now see claim it too. In a turn that tried none,
//   telling again a write that ran earlier in the conversation (`earlier.ts`) claims nothing new;
// - `unread_id`: it writes an identifier (a UUID) that no tool of the turn returned and the person did not write; one
//   inside a web address belongs to another site's page;
// - `unread_link`: it writes a web address that no tool of the turn returned, the host's own tools did not consult and
//   the person did not write; unchecked when the host does not say what its own tools consulted;
// - `unknown_screen`: it links a screen this app does not serve.
import { type Earlier, wasDone } from './earlier';
import { linkPaths, parseMarkdown } from './markdown';

export interface Executed {
  name: string;
  /** `page`: a tool of the open page, done there. */
  kind: 'query' | 'command' | 'page' | '';
  outcome: 'ok' | 'error' | 'refused' | 'cancelled';
  app?: string;
  /** Where it happened, as the server names it in the person's language (the platform by its screen). */
  app_name?: string;
  /** The platform's screen it happened on, by its key (`assistant.screens.<key>`); none for an app's. */
  screen?: string;
  /** Why it failed, in a sentence for its receipt, by the language it was said in (`{ es: '…' }`). */
  reason?: Reason;
}

/** A sentence by the language it was said in: shown only to who reads that one. */
export type Reason = Record<string, string>;

export type GroundingNotice = 'claimed_change' | 'unread_id' | 'unread_link' | 'unknown_screen';

// The assistant says what it did: a claim wherever it stands, next to an instruction or after a «cuando».
const OWN = [
  /\b(he|hemos)\s+(cread[oa]|añadid[oa]|anadid[oa]|actualizad[oa]|cambiad[oa]|modificad[oa]|borrad[oa]|eliminad[oa]|guardad[oa]|anulad[oa]|registrad[oa]|dad[oa] de alta|cobrad[oa]|cerrad[oa]|abiert[oa])\b/i,
  /\b(?:I|we)(?:['’]ve|\s+have)?\s+(created|added|updated|changed|modified|deleted|removed|saved|voided|registered|closed|opened)\b/i,
];
// A change reported as done, with no one saying who did it: a claim unless it is an instruction or a supposition.
const DONE = [
  /\bse\s+ha(n)?\s+(cread[oa]s?|añadid[oa]s?|actualizad[oa]s?|cambiad[oa]s?|modificad[oa]s?|borrad[oa]s?|eliminad[oa]s?|guardad[oa]s?|anulad[oa]s?|registrad[oa]s?)\b/i,
  /\b(has|have)\s+been\s+(created|added|updated|changed|modified|deleted|removed|saved|voided|registered|closed|opened)\b/i,
  /\b(?:is|are)\s+now\s+(created|added|updated|changed|modified|deleted|removed|saved|voided|registered)\b/i,
];
// «Ya está creado» reads «it is now created» and «it is already created». After a turn that only read, it tells how the
// reads found the record, as «is already created» does: a claim then only when the answer says it is done or «ahora».
const ALREADY =
  /\bya\s+est[áa]n?\s+(cread[oa]s?|añadid[oa]s?|anadid[oa]s?|actualizad[oa]s?|cambiad[oa]s?|modificad[oa]s?|guardad[oa]s?|registrad[oa]s?)\b/i;
// The answer says it changed nothing at all: a change it reports with no one saying who made it tells how things are.
// What the assistant says it did itself stays a claim, and a denial of a part («nada más», «anything else») denies
// nothing.
const CHANGED_NOTHING =
  /^[^\p{L}]*(?:(?:y|e|and)\s+)?(?:no\s+(?:he|hemos|ha|se\s+ha)\s+(?:cambiado|modificado|tocado)\s+nada|nada\s+(?:ha\s+cambiado|se\s+ha\s+(?:cambiado|modificado|tocado))|(?:i|we)\s+(?:have\s+not|haven['’]t|did\s+not|didn['’]t)\s+(?:change|changed|modify|modified|touch|touched)\s+anything|nothing\s+(?:has\s+been\s+|was\s+|has\s+)?(?:changed|modified|touched))[^\p{L}]*$/iu;
// How things stay: a claim only when the answer says it is done, in the same clause («ya», «ahora», «now») or in a
// clause or sentence of its own just before («Listo, …», «¡Hecho! …», «Done: …»). «the price is updated every night»
// describes how things are: at the end of its clause only.
const STATE = [
  /\bqueda(n)?\s+(guardad[oa]s?|cread[oa]s?|actualizad[oa]s?|registrad[oa]s?)\b/i,
  /\b(?:is|are)\s+(created|added|updated|changed|modified|deleted|removed|saved|voided|registered)\s*$/i,
];
// A sentence ends at . ! ? or a line break; a clause also at the rest of the punctuation or at «pero» / «but»:
// «No he creado el negocio, pero he actualizado el precio» claims.
const SENTENCE = /[.!?¡¿\n]/;
const CLAUSE = /[.;,:!?¡¿\n—–]|\s(?:pero|but)\s/i;
/** One of `words` as a whole word, by Unicode letters (`\b` takes «á» for a boundary). */
const word = (words: string) => new RegExp(`(?:^|[^\\p{L}\\p{N}])(?:${words})(?![\\p{L}\\p{N}])`, 'iu');
// «sin» / «without» are no denial: «sin problemas se ha guardado» claims a change.
const NEGATION = new RegExp(`${word('no|not|nunca|never|nada|nothing|none|ning[uú]n[oa]?|tampoco').source}|n['’]t(?![\\p{L}\\p{N}])`, 'iu');
// A relative clause tells how the record it hangs from is, not what the turn did: one that opens the clause («el nombre,
// que ya está registrado como…», «the name, which has been registered as…») or «cuyo» / «whose» with the subject of its
// own verb right after («un ticket cuyo cliente se ha borrado»).
const RELATIVE =
  /^[^\p{L}]*(?:que|which|cuy[oa]s?|whose)(?![\p{L}\p{N}])|(?:^|[^\p{L}\p{N}])(?:cuy[oa]s?|whose)(?:\s+[\p{L}\p{N}]+){1,2}\s+$/iu;
// A supposition: the clause and the rest of its sentence say what happens if or when, not what happened.
const SUPPOSITION = word('si|cuando|una vez|en cuanto|hasta que|despu[eé]s de que|a menos que|if|when|once|as soon as|after|until|unless');
// An instruction: a clause that opens with the verb of a step («Pulsa…», «Tap…»).
const INSTRUCTION =
  /^[^\p{L}]*(?:please\s+)?(?:pulsa|pulse|toca|toque|haz|haga|ve|vaya|abre|abra|elige|elija|selecciona|seleccione|escribe|escriba|introduce|introduzca|confirma|confirme|rellena|rellene|añade|añada|busca|busque|comprueba|compruebe|revisa|revise|guarda|guarde|activa|active|desactiva|desactive|indica|indique|configura|configure|int[eé]nta(?:lo)?|int[eé]nte(?:lo)?|vuelve|vuelva|recarga|recargue|press|tap|click|go|open|choose|select|enter|type|confirm|fill|add|search|check|save|try|retry|reload|refresh)(?![\p{L}\p{N}])/iu;
const NOW = word('ya|ahora|now');
// A headline in the participle: the clause opens with the verb of a change and goes on with what changed, after an
// article, a possessive, «to» / «a» or a name, a number or a quote. How a record reads takes none of them («Created by
// Ana», «Created on 3 November», «Updated every night», «Actualizado a diario», «Deleted customers can be restored»).
// Opening hours read like a headline («Closed Sundays», «Cerrado los domingos»): closing and opening are left out.
const HEADLINE =
  /^[^\p{L}\p{N}]*(?:(switched|turned)|updated|created|added|changed|modified|deleted|removed|saved|voided|registered|enabled|disabled|activated|deactivated|renamed|(?:cambiad|actualizad|cread|añadid|anadid|modificad|borrad|eliminad|guardad|anulad|registrad|activad|desactivad)[oa]s?)\s+/iu;
// Case-sensitive: a capital opens a name («Created Café Triana»), not «Created by».
const CHANGED =
  /^(?:(?:to|from|the|an?|your|my|our|their|its|this|that|these|those|it|them|el|la|los|las|lo|un|una|unos|unas|tus?|sus?|mis?|este|esta|estos|estas|ese|esa|esos|esas|al)(?![\p{L}\p{N}])(?!\s+(?:diario|menudo|mano|few|las?\s+\d))|[\p{Lu}\p{N}«"“‘'*])/u;
const SWITCH = /^(?:on|off)(?![\p{L}\p{N}])/iu;
// When a record was made or changed is how it reads, no headline: «Created this morning», «Updated 3 days ago»,
// «Created 3 November 2026», «Creado el 3 de noviembre», «Actualizado el lunes», «Creado este mes».
const WHEN =
  /^(?:(?:this|el|este|esta|la)\s+(?:\p{N}|pasad[oa]|otro\s+d[ií]a|d[ií]a|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo|semana|mes|año|mañana|tarde|noche|morning|afternoon|evening|night|week|weekend|month|year|monday|tuesday|wednesday|thursday|friday|saturday|sunday)(?![\p{L}'’])|\p{N}+(?:\s+(?:seconds?|minutes?|hours?|days?|weeks?|months?|years?)\s+ago|(?:st|nd|rd|th)?\s+(?:of\s+)?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)|\s+de\s+\p{L}|[/.-]\p{N}{1,2}[/.-]\p{N}))/iu;
// What the person should now see: «should now», «now … should», «ya / ahora debería», «debería verse ahora».
const EXPECTED = [
  /(?:^|[^\p{L}\p{N}])should\s+now(?![\p{L}\p{N}])/iu,
  /(?:^|[^\p{L}\p{N}])now\s+(?!that(?![\p{L}\p{N}]))(?:[\p{L}\p{N}'’]+\s+){0,3}should(?![\p{L}\p{N}])/iu,
  /(?:^|[^\p{L}\p{N}])(?:ya|ahora)\s+(?!que(?![\p{L}\p{N}]))(?:[\p{L}\p{N}]+\s+){0,3}deber[ií]an?(?![\p{L}\p{N}])/iu,
  /(?:^|[^\p{L}\p{N}])deber[ií]an?\s+(?:(?:verse|estar|ser|aparecer|salir|quedar)\s+)?(?:ya|ahora)(?![\p{L}\p{N}])/iu,
];
// Advice to the person («You should now go to Account») and things as they were are no effect of a change.
const ADVICE = /(?:^|[^\p{L}\p{N}])you\s+(?:[\p{L}'’]+\s+)?should(?![\p{L}\p{N}])/iu;
const UNCHANGED = word(
  'still|unchanged|as before|as it was|the same|stays?|remains?|todav[ií]a|sigue|siguen|seguir|igual|como antes|como estaba|como est[aá]|sin cambios|quedarse|mantenerse',
);
const SAYS_DONE = /^[^\p{L}]*(?:listo|lista|listos|listas|hecho|hecha|hechos|hechas|done|all set)[^\p{L}]*$/iu;
// A web address (`https://…`, `www.…`), bare, in a Markdown link or between «<» and «>»; it never ends in the
// punctuation of the sentence around it («(https://boe.es/doc).»). Read as one character (`ADDRESS`): its dots and
// question marks end no sentence.
const WEB_ADDRESS = /(?:\bhttps?:\/\/|\bwww\.)[^\s<>()[\]{}"'«»“”‘’]*[^\s<>()[\]{}"'«»“”‘’.,;:!?…]/giu;
const ADDRESS = '\uE000';
// A sentence that names where what it says comes from: «según», «de acuerdo con», «el BOE publica que», «according to»,
// «the AEAT says». An English reporting verb that is also a noun («the notes have been saved») takes «that».
const ATTRIBUTION = word(
  'seg[uú]n|de acuerdo con|conforme a|(?:publica|informa|recoge|indica|explica|dice|señala|anuncia|afirma|establece)(?:\\s+de)?\\s+que|according to|as (?:reported|published|stated) (?:by|in)|says|(?:reports|states|explains|announced|announces|published|publishes|indicates)\\s+that',
);
// A line of the sources an answer closes with: one web address, alone, in a list, as a Markdown link, between «<» and
// «>» or after «Fuentes:» / «Sources:».
const SOURCE_LINE = /^\s*(?:(?:[-*+•]|\d+[.)])\s+)?(?:[*_]*(?:fuentes?|sources?)[*_]*\s*:[*_]*\s*)?(?:\[[^\]\n]*\]\(|<)?\uE000[)>]?[\s*_]*$/iu;

/** Whether `text` (its web addresses read as `ADDRESS`) closes with the web address of a source. */
function closesWithSources(text: string): boolean {
  return SOURCE_LINE.test(text.trimEnd().split('\n').at(-1) ?? '');
}

/** Where `patterns` hit in `clause`, with no negation before the verb: the text before the hit, or null. */
function hit(patterns: RegExp[], clause: string): string | null {
  for (const pattern of patterns) {
    const found = pattern.exec(clause);
    if (found !== null && !NEGATION.test(clause.slice(0, found.index))) return clause.slice(0, found.index);
  }
  return null;
}

/** Whether `clause` opens with a change told as done in the participle and goes on with what changed. */
function headline(clause: string): boolean {
  const found = HEADLINE.exec(clause);
  if (found === null) return false;
  const rest = clause.slice(found[0].length);
  if (WHEN.test(rest)) return false;
  return CHANGED.test(rest) || (found[1] !== undefined && SWITCH.test(rest));
}

/** Whether `clause` says what the person should now see, with no negation, advice or things as they were. */
function expectsEffect(clause: string): boolean {
  if (NEGATION.test(clause) || UNCHANGED.test(clause) || ADVICE.test(clause)) return false;
  return EXPECTED.some((pattern) => pattern.test(clause));
}

/** What a sentence reads with: whether a write was tried, it is a question, a source says it, and what came before. */
interface Reading {
  tried: boolean;
  /** The turn only read, and its reads went through. */
  onlyRead: boolean;
  /** The answer says it changed nothing, and the turn tried no write. */
  denied: boolean;
  asked: boolean;
  news: boolean;
  /** The sentence before, or a clause before in this one, says it is done. */
  done: boolean;
  /** The sentence before is a step. */
  step: boolean;
}

/** Whether a change was told (`before`: the text before it in its clause, null with none) and not as a supposition. */
function told(before: string | null): before is string {
  return before !== null && !SUPPOSITION.test(before);
}

/** Whether `clause`, neither a step nor a supposition, tells a change as done. */
function toldInClause(clause: string, reading: Reading): boolean {
  const reported = hit(DONE, clause);
  const state = hit(STATE, clause);
  // How things stay after «Listo» is the turn's own change, in a relative clause too.
  const stays = told(state) && (reading.done || NOW.test(state));
  if (!reading.news && ((told(reported) && !RELATIVE.test(reported)) || stays || toldAlready(clause, reading))) return true;
  return reading.tried && !reading.asked && (headline(clause) || (!reading.step && expectsEffect(clause)));
}

/** Whether `clause` tells a change as done with «ya está»: after a turn that only read, only as the answer's own. */
function toldAlready(clause: string, reading: Reading): boolean {
  const before = hit([ALREADY], clause);
  return told(before) && !RELATIVE.test(before) && (!reading.onlyRead || reading.done || NOW.test(before));
}

/** Whether some clause of `sentence` says the assistant made a change in this turn. */
function sentenceClaims(sentence: string, reading: Reading): boolean {
  let instructed = false;
  let supposed = false;
  let done = reading.done;
  for (const clause of sentence.split(CLAUSE)) {
    if (hit(OWN, clause) !== null) return true;
    instructed ||= INSTRUCTION.test(clause);
    if (!reading.denied && !instructed && !supposed && toldInClause(clause, { ...reading, done })) return true;
    supposed ||= SUPPOSITION.test(clause);
    done ||= SAYS_DONE.test(clause);
  }
  return false;
}

/**
 * The parts of `answer` that say the assistant made a change (see `claimed_change` above), each from the sentence that
 * says so to the next one that does; `turn`: whether a write of the turn was tried and did not go through, and whether
 * the turn only read.
 */
function claims(answer: string, turn: Pick<Reading, 'tried' | 'onlyRead'>): string[] {
  const text = answer.replace(WEB_ADDRESS, ADDRESS);
  const denied = !turn.tried && text.split(CLAUSE).some((clause) => CHANGED_NOTHING.test(clause));
  const sourced = closesWithSources(text);
  let before = { done: false, step: false };
  const starts: number[] = [];
  let at = 0;
  for (const sentence of text.split(SENTENCE)) {
    // A question («Changed your mind?») tells nothing as done: the sentence ends at the one character after it.
    const asked = text.charAt(at + sentence.length) === '?';
    const start = at;
    at += sentence.length + 1;
    if (sentence.trim() === '') continue;
    // What a source says: a change told with no one saying who made it is its news, not the assistant's.
    const news = sourced || sentence.includes(ADDRESS) || ATTRIBUTION.test(sentence);
    if (sentenceClaims(sentence, { ...turn, denied, asked, news, ...before })) starts.push(start);
    before = { done: SAYS_DONE.test(sentence), step: sentence.split(CLAUSE).some((clause) => INSTRUCTION.test(clause)) };
  }
  return starts.map((start, index) => text.slice(start, starts[index + 1]));
}
const UUID = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;
// What tells no page from another: the scheme and «www.» before the site.
const SCHEME = /^(?:https?:\/\/)?(?:www\.)?/;

// What may close an address and is no part of its page: its last slash, and the Markdown marks around it (bold, code, a cell).
const CLOSING = /[/*`|]+$/;

/** Whether `answer` writes a web address whose page `read` never names; the root of a site read is read. */
function writesUnreadLink(answer: string, read: string): boolean {
  const pages = (answer.match(WEB_ADDRESS) ?? []).map((address) => address.toLowerCase().replace(SCHEME, '').replace(CLOSING, ''));
  return pages.some((page) => !read.includes(page));
}

export function groundingNotices(input: {
  answer: string;
  executed: Executed[];
  /** What each tool of the turn returned (its JSON). */
  results: string[];
  /** The person's last question. */
  question: string;
  /** The web addresses the host's own tools consulted in the turn (a web search); none when the host does not say. */
  sources?: string[];
  /** What was done earlier in the conversation (`earlierWrites`). */
  earlier?: Earlier[];
  screenExists: (path: string) => boolean;
}): GroundingNotice[] {
  const found: GroundingNotice[] = [];
  const changes = input.executed.filter((row) => row.kind === 'command' || row.kind === 'page');
  const wrote = changes.some((row) => row.outcome === 'ok');
  const tried = changes.length > 0;
  const onlyRead = !tried && input.executed.some((row) => row.kind === 'query' && row.outcome === 'ok');
  // A write tried now and not done is no change, though one like it ran before.
  const earlier = tried ? [] : (input.earlier ?? []);
  if (!wrote && claims(input.answer, { tried, onlyRead }).some((claim) => !wasDone(claim, earlier))) found.push('claimed_change');
  const read = `${input.results.join('\n')}\n${input.question}`.toLowerCase();
  const ids = input.answer.replace(WEB_ADDRESS, ' ').match(UUID) ?? [];
  if (ids.some((id) => !read.includes(id.toLowerCase()))) found.push('unread_id');
  if (input.sources && writesUnreadLink(input.answer, `${read}\n${input.sources.join('\n').toLowerCase()}`)) found.push('unread_link');
  if (linkPaths(parseMarkdown(input.answer)).some((path) => !input.screenExists(path))) found.push('unknown_screen');
  return found;
}
