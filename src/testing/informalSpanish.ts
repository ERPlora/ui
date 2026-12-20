// ERPlora's Spanish addresses the person as «tú», never as «usted». A text that slips into «usted» is nearly always one
// nobody wrote for ERPlora: a translation copied from a library or a default nobody reread («Gracias por su compra»).
// The Hub's and the SaaS's catalogue tests read every Spanish message with this.
//
// What counts, and only it: «usted» itself; the thanks of a shop counter («gracias por su…»); a command with its
// pronoun at the end («Asegúrese», «Inténtelo»); and a command that opens with a capital, as at the start of a
// sentence or in a text in capitals («Introduzca…», «INTRODUZCA EL PIN»), or that follows «por favor». The capital is
// what tells the command from the same verb in the third person («elija lo que elija»). «su» alone never counts, not
// even opening a sentence: it is also «its», «her» and «their» («Su categoría fiscal no está activa»).

/** The commands a screen gives, in the form that addresses the person as «usted». */
const FORMAL_COMMANDS = [
  'introduzca', 'pulse', 'haga', 'seleccione', 'escriba', 'compruebe', 'revise', 'vuelva', 'contacte', 'espere', 'consulte',
  'indique', 'elija', 'acepte', 'confirme', 'añada', 'rellene', 'cambie', 'elimine', 'abra', 'guarde', 'descargue', 'suba',
  'inicie', 'cancele', 'verifique', 'recuerde', 'tenga', 'utilice', 'siga', 'copie', 'pegue', 'conecte', 'desconecte',
  'proporcione', 'ingrese', 'especifique', 'corrija',
];

/** Any of `forms` as a whole word. JavaScript's `\b` knows no accented letter: a word ends where no letter follows. */
const anyWord = (forms: readonly string[]): string => String.raw`(?<!\p{L})(?:${forms.join('|')})(?!\p{L})`;

/** «usted», the counter's thanks, a command after «por favor» and a command with its pronoun at the end, in any case. */
const ALWAYS_FORMAL = new RegExp(
  anyWord([
    'ustede?s?',
    'gracias por sus?',
    String.raw`por favor,?\s+(?:${FORMAL_COMMANDS.join('|')})`,
    'asegúrese', 'inténtelo', 'introdúzcal[oa]s?', 'póngase', 'diríjase', 'regístrese', 'contáctenos', 'escríbanos', 'llámenos',
    'disculpen?', 'perdone',
  ]),
  'iu',
);

/** A command in any case; it counts only when it opens with a capital. */
const COMMAND = new RegExp(anyWord(FORMAL_COMMANDS), 'giu');

const opensWithACapital = (word: string): boolean => word.charAt(0) !== word.charAt(0).toLowerCase();

/** Whether `text` addresses the person as «usted». */
export function addressesAsUsted(text: string): boolean {
  return ALWAYS_FORMAL.test(text) || [...text.matchAll(COMMAND)].some(([word]) => opensWithACapital(word));
}

/** Every message of `messages` that addresses the person as «usted», as «key: message». */
export function formalMessages(messages: ReadonlyMap<string, string>): string[] {
  return [...messages].filter(([, message]) => addressesAsUsted(message)).map(([key, message]) => `${key}: ${message}`);
}
