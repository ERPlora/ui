// `formatPercent`: the one way a percentage is shown (a tax rate, a commission, a discount) — a number in percent, or
// the text of a decimal as the server sends one («21.00»), with its sign where the person's language puts it: «21%» in
// English, «21 %» in Spanish. Pages never write the sign themselves. What is no number stays as it came.

export interface FormatPercentOptions {
  /** Exactly this many decimals («21.00%»); by default up to two and none it does not need. */
  decimals?: number;
}

const formatters = new Map<string, Intl.NumberFormat>();

function formatter(locale: string, decimals: number | undefined): Intl.NumberFormat {
  const key = `${locale}|${decimals ?? ''}`;
  let found = formatters.get(key);
  if (!found) {
    found = new Intl.NumberFormat(locale, {
      style: 'percent',
      minimumFractionDigits: decimals ?? 0,
      maximumFractionDigits: decimals ?? 2,
    });
    formatters.set(key, found);
  }
  return found;
}

export function formatPercent(percent: unknown, locale: string, options: FormatPercentOptions = {}): string {
  const number =
    typeof percent === 'number' ? percent : typeof percent === 'string' && percent.trim() !== '' ? Number(percent) : NaN;
  if (!Number.isFinite(number)) return String(percent);
  return formatter(locale, options.decimals).format(number / 100);
}
