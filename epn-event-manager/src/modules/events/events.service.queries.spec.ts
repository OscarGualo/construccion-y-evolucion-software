import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { EventsService } from './events.service';
import { CreateEventEntity } from '../../database/entities/create-event.entity';
import { UpdateEventEntity } from '../../database/entities/update-event.entity';
import { DeleteEventEntity } from '../../database/entities/delete-event.entity';
import { QueryEventEntity } from '../../database/entities/query-event.entity';

type Row = Record<string, unknown>;

// Repositorio falso con lo necesario para consultas y estadisticas
// (equivalente a un @Mock de JpaRepository en Mockito).
const mockRepo = (rows: Row[]) => {
  const bySource = Object.entries(
    rows.reduce<Record<string, number>>((acc, r) => {
      const key = r.source as string;
      acc[key] = (acc[key] ?? 0) + 1;
      return acc;
    }, {}),
  ).map(([source, count]) => ({ source, count }));

  const queryBuilder = {
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    groupBy: jest.fn().mockReturnThis(),
    getRawMany: jest.fn(() => Promise.resolve(bySource)),
  };

  return {
    find: jest.fn(() => Promise.resolve(rows)),
    findBy: jest.fn((where: Row) =>
      Promise.resolve(
        rows.filter((r) => Object.entries(where).every(([k, v]) => r[k] === v)),
      ),
    ),
    count: jest.fn(() => Promise.resolve(rows.length)),
    createQueryBuilder: jest.fn(() => queryBuilder),
  };
};

describe('EventsService - consultas y estadisticas (perfectivo)', () => {
  let service: EventsService;
  let repos: Record<string, ReturnType<typeof mockRepo>>;

  beforeEach(async () => {
    repos = {
      create: mockRepo([
        { id: 1, source: 'crud-planetas', entity: 'planet' },
        { id: 2, source: 'crud-libros', entity: 'book' },
      ]),
      update: mockRepo([{ id: 1, source: 'crud-planetas', entity: 'planet' }]),
      delete: mockRepo([{ id: 1, source: 'crud-planetas', entity: 'planet' }]),
      query: mockRepo([
        { id: 1, source: 'crud-planetas', entity: 'planet' },
        { id: 2, source: 'crud-libros', entity: 'book' },
        { id: 3, source: 'crud-libros', entity: 'book' },
      ]),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EventsService,
        {
          provide: getRepositoryToken(CreateEventEntity),
          useValue: repos.create,
        },
        {
          provide: getRepositoryToken(UpdateEventEntity),
          useValue: repos.update,
        },
        {
          provide: getRepositoryToken(DeleteEventEntity),
          useValue: repos.delete,
        },
        {
          provide: getRepositoryToken(QueryEventEntity),
          useValue: repos.query,
        },
      ],
    }).compile();

    service = module.get(EventsService);
  });

  it('GET /stats: incluye query_events en el detalle y en el total', async () => {
    const stats = await service.getStats();

    expect(stats).toMatchObject({
      create: 2,
      update: 1,
      delete: 1,
      query: 3,
      total: 7,
    });
  });

  it('GET /stats: agrega conteos por source sumando las 4 tablas', async () => {
    const stats = await service.getStats();

    expect(stats.bySource).toEqual({ 'crud-planetas': 4, 'crud-libros': 3 });
    // La agregacion se hace con GROUP BY en la base, no cargando filas
    for (const repo of Object.values(repos)) {
      expect(repo.createQueryBuilder).toHaveBeenCalledTimes(1);
      expect(repo.find).not.toHaveBeenCalled();
    }
  });

  it('GET /events: devuelve las filas de las 4 tablas etiquetadas con _table', async () => {
    const all = (await service.findAll()) as Row[];

    expect(all).toHaveLength(7);
    const tables = new Set(all.map((e) => e._table));
    expect(tables).toEqual(
      new Set([
        'create_events',
        'update_events',
        'delete_events',
        'query_events',
      ]),
    );
  });

  it('GET /events/source/:source: filtra en las 4 tablas y etiqueta _table', async () => {
    const rows = (await service.findBySource('crud-libros')) as Row[];

    expect(rows).toHaveLength(3);
    expect(rows.every((r) => r.source === 'crud-libros')).toBe(true);
    expect(rows.map((r) => r._table)).toEqual([
      'create_events',
      'query_events',
      'query_events',
    ]);
  });

  it('GET /events/entity/:entity: filtra en las 4 tablas y etiqueta _table', async () => {
    const rows = (await service.findByEntity('planet')) as Row[];

    expect(rows).toHaveLength(4);
    expect(rows.every((r) => typeof r._table === 'string')).toBe(true);
    for (const repo of Object.values(repos)) {
      expect(repo.findBy).toHaveBeenCalledWith({ entity: 'planet' });
    }
  });
});
