import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateEventDto } from './create-event.dto';

const valid = {
  source: 'crud-planetas',
  entity: 'planet',
  action: 'CREATE',
  title: 'Planeta creado',
  description: 'Se creo Marte',
  payload: { id: 1, name: 'Marte' },
};

const errorsFor = async (body: Record<string, unknown>) => {
  const errors = await validate(plainToInstance(CreateEventDto, body));
  return errors.map((e) => e.property);
};

describe('CreateEventDto (preventivo)', () => {
  it('acepta el payload de ejemplo de la guia', async () => {
    expect(await errorsFor(valid)).toEqual([]);
  });

  it('acepta action en minusculas y sin description ni payload', async () => {
    const { description, payload, ...rest } = valid;
    void description;
    void payload;
    expect(await errorsFor({ ...rest, action: 'delete' })).toEqual([]);
  });

  it('rechaza un cuerpo vacio indicando los campos obligatorios', async () => {
    expect(await errorsFor({})).toEqual(
      expect.arrayContaining(['source', 'entity', 'action', 'title']),
    );
  });

  it('rechaza acciones fuera de CREATE/UPDATE/DELETE/QUERY', async () => {
    expect(await errorsFor({ ...valid, action: 'LOGIN' })).toEqual(['action']);
  });

  it.each([
    ['source', 'a'.repeat(51)],
    ['entity', 'a'.repeat(51)],
    ['title', 'a'.repeat(101)],
    ['description', 'a'.repeat(501)],
  ])('rechaza %s demasiado largo', async (field, value) => {
    expect(await errorsFor({ ...valid, [field]: value })).toEqual([field]);
  });

  it.each([["planet' OR '1'='1"], ['<script>'], ['crud planetas']])(
    'rechaza source con caracteres no permitidos: %s',
    async (source) => {
      expect(await errorsFor({ ...valid, source })).toEqual(['source']);
    },
  );

  it.each([['texto'], [[1, 2, 3]], [42]])(
    'rechaza payload que no es un objeto: %j',
    async (payload) => {
      expect(await errorsFor({ ...valid, payload })).toEqual(['payload']);
    },
  );
});
