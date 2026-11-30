/**
 * Regla adaptativa: toda fecha que el hub guarda o devuelve va en UTC con
 * formato ISO 8601 (ej. 2026-11-28T21:14:07.494Z), sin importar la region ni
 * la zona horaria del servidor donde corre.
 */

/** Fecha y hora actual en UTC ISO 8601. Unica fuente de fechas del hub. */
export function nowUtc(): string {
  return new Date().toISOString();
}

/**
 * Los eventos guardados antes del cambio no indican su zona horaria. Se asume
 * la del servidor original: Ecuador continental, UTC-5 sin horario de verano.
 */
const LEGACY_UTC_OFFSET_HOURS = -5;

/** Formato antiguo de toLocaleString en espanol: d/m/aaaa, h:mm:ss [a. m.|p. m.] */
const LEGACY_FORMAT =
  /^(\d{1,2})\/(\d{1,2})\/(\d{4}),?\s+(\d{1,2}):(\d{2}):(\d{2})(?:\s*([ap])\.?\s*m\.?)?$/i;

const ISO_FORMAT = /^\d{4}-\d{2}-\d{2}T/;

/**
 * Convierte una fecha guardada (ISO o formato local antiguo) a UTC ISO 8601.
 * Devuelve null si el texto no se puede interpretar.
 */
export function toUtcIso(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }
  const text = value.trim();

  if (ISO_FORMAT.test(text)) {
    const date = new Date(text);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }

  const match = LEGACY_FORMAT.exec(text);
  if (!match) {
    return null;
  }
  const [, day, month, year, hours, minutes, seconds, meridiem] = match;
  if (Number(month) > 12 || Number(day) > 31) {
    return null;
  }

  let hour = Number(hours);
  if (meridiem?.toLowerCase() === 'p' && hour < 12) hour += 12;
  if (meridiem?.toLowerCase() === 'a' && hour === 12) hour = 0;

  const utcMillis = Date.UTC(
    Number(year),
    Number(month) - 1,
    Number(day),
    hour - LEGACY_UTC_OFFSET_HOURS,
    Number(minutes),
    Number(seconds),
  );
  return new Date(utcMillis).toISOString();
}
