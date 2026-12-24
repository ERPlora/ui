// `formatTimeZone`: a time zone as erplora.com names it where the business picks it, «Canarias (hora de Europa
// occidental)»: its city in the person's language and the name of its time, true all year (an offset, «GMT+2», stops
// being true when the clocks change). Intl does not name cities, so they come from CLDR, the data Intl itself is built
// on. What is no zone stays as it came.
import enZones from 'cldr-dates-full/main/en/timeZoneNames.json';
import esZones from 'cldr-dates-full/main/es/timeZoneNames.json';

interface ZoneNames {
  [part: string]: ZoneNames | string | undefined;
}

const CITIES: Record<string, ZoneNames | undefined> = {
  en: enZones.main.en.dates.timeZoneNames.zone,
  es: esZones.main.es.dates.timeZoneNames.zone,
};

/** The city as CLDR names it in `locale`; where it has no name of its own, the end of the zone, which is CLDR's rule. */
function cityName(zone: string, locale: string): string {
  let names: ZoneNames | string | undefined = CITIES[locale];
  for (const part of zone.split('/')) names = typeof names === 'object' ? names[part] : undefined;
  const city = typeof names === 'object' ? names.exemplarCity : undefined;
  return typeof city === 'string' ? city : zone.slice(zone.lastIndexOf('/') + 1).replace(/_/g, ' ');
}

/** `at` only picks the name of the time where a zone has had several. */
export function formatTimeZone(zone: string, locale: string, at: Date = new Date()): string {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat(locale, { timeZone: zone, timeZoneName: 'longGeneric' }).formatToParts(at);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return zone;
  }
  const city = cityName(zone, locale);
  const name = parts.find((part) => part.type === 'timeZoneName')?.value;
  return name ? `${city} (${name})` : city;
}
