import { nowUtc, toUtcIso } from './dates';

const ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

describe('Fechas del hub (adaptativo)', () => {
  const originalTz = process.env.TZ;

  afterEach(() => {
    if (originalTz === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = originalTz;
    }
    jest.useRealTimers();
  });

  describe('nowUtc', () => {
    it('devuelve UTC ISO 8601', () => {
      expect(nowUtc()).toMatch(ISO_UTC);
    });

    it.each(['America/Guayaquil', 'UTC', 'Asia/Tokyo'])(
      'da el mismo resultado con el servidor en %s',
      (tz) => {
        jest.useFakeTimers().setSystemTime(new Date('2026-11-28T21:14:07Z'));
        process.env.TZ = tz;

        expect(nowUtc()).toBe('2026-11-28T21:14:07.000Z');
      },
    );
  });

  describe('toUtcIso (datos guardados antes del cambio)', () => {
    it.each([
      // Formato 12 h con espacio no separable entre "p." y "m."
      ['5/5/2026, 2:21:04 p.\u00a0m.', '2026-05-05T19:21:04.000Z'],
      ['5/5/2026, 12:05:00 a.\u00a0m.', '2026-05-05T05:05:00.000Z'],
      ['26/11/2026, 17:33:22', '2026-11-26T22:33:22.000Z'],
      ['28/11/2026, 21:30:00', '2026-11-29T02:30:00.000Z'],
      ['2026-11-28T21:14:07.494Z', '2026-11-28T21:14:07.494Z'],
    ])('%s -> %s', (stored, expected) => {
      expect(toUtcIso(stored)).toBe(expected);
    });

    it.each([[null], [undefined], [''], ['ayer'], ['32/13/2026, 10:00:00']])(
      'devuelve null si no puede interpretar %p',
      (stored) => {
        expect(toUtcIso(stored)).toBeNull();
      },
    );
  });
});
