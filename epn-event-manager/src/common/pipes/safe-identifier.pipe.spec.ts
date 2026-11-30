import { ArgumentMetadata, BadRequestException } from '@nestjs/common';
import { SafeIdentifierPipe } from './safe-identifier.pipe';

describe('SafeIdentifierPipe (preventivo)', () => {
  const pipe = new SafeIdentifierPipe();
  const meta: ArgumentMetadata = { type: 'param', data: 'entity' };

  it.each([['planet'], ['crud-planetas'], ['crud_libros.v2']])(
    'acepta identificadores validos: %s',
    (value) => {
      expect(pipe.transform(value, meta)).toBe(value);
    },
  );

  it('recorta espacios al inicio y al final', () => {
    expect(pipe.transform('  planet ', meta)).toBe('planet');
  });

  it.each([
    [''],
    ['   '],
    ["planet' OR '1'='1"],
    ['planet;DROP TABLE create_events'],
    ['a'.repeat(51)],
  ])('rechaza con 400: %s', (value) => {
    expect(() => pipe.transform(value, meta)).toThrow(BadRequestException);
  });
});
