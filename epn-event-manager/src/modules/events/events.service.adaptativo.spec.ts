import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { EventsService } from './events.service';
import { CreateEventEntity } from '../../database/entities/create-event.entity';
import { UpdateEventEntity } from '../../database/entities/update-event.entity';
import { DeleteEventEntity } from '../../database/entities/delete-event.entity';
import { QueryEventEntity } from '../../database/entities/query-event.entity';

type Row = Record<string, unknown>;

const ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

const mockRepo = (rows: Row[] = []) => ({
  create: jest.fn((data: Row) => data),
  save: jest.fn((entity: Row) => Promise.resolve(entity)),
  find: jest.fn(() => Promise.resolve(rows)),
  findBy: jest.fn(() => Promise.resolve(rows)),
});

describe('EventsService - regla de fechas UTC ISO 8601 (adaptativo)', () => {
  let service: EventsService;
  let repos: Record<
    'create' | 'update' | 'delete' | 'query',
    ReturnType<typeof mockRepo>
  >;

  beforeEach(async () => {
    // Datos nuevos y antiguos como los que hay en la base del hub.
    repos = {
      create: mockRepo([
        { id: 1, title: 'mayo', recorded_at: '5/5/2026, 2:21:04 p.\u00a0m.' },
        { id: 2, title: 'nuevo', recorded_at: '2026-11-28T21:14:07.494Z' },
      ]),
      update: mockRepo([
        { id: 1, title: 'mayo', timestamp: '5/5/2026, 2:21:45 p.\u00a0m.' },
      ]),
      delete: mockRepo([
        { id: 1, title: 'noviembre', createdAt: '26/11/2026, 18:00:50' },
      ]),
      query: mockRepo([
        { id: 1, title: 'mayo', event_date: '5/5/2026, 2:25:00 p.\u00a0m.' },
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

  it.each([
    ['CREATE', 'create', 'recorded_at'],
    ['UPDATE', 'update', 'timestamp'],
    ['DELETE', 'delete', 'createdAt'],
    ['QUERY', 'query', 'event_date'],
  ] as const)(
    'POST %s guarda la fecha en UTC ISO en su columna (%s.%s)',
    async (action, repo, column) => {
      await service.registerEvent({
        source: 'crud-planetas',
        entity: 'planet',
        action,
        title: 'Prueba',
      });

      const saved = repos[repo].save.mock.calls[0][0];
      expect(saved[column]).toMatch(ISO_UTC);
    },
  );

  it('GET /events agrega occurredAt en UTC ISO a datos nuevos y antiguos', async () => {
    const events = (await service.findAll()) as Row[];

    expect(events).toHaveLength(5);
    for (const event of events) {
      expect(event.occurredAt).toMatch(ISO_UTC);
    }
  });

  it('GET /events conserva las columnas originales (compatibilidad)', async () => {
    const events = (await service.findAll()) as Row[];
    const legacy = events.find((event) => event._table === 'delete_events');

    expect(legacy).toMatchObject({
      createdAt: '26/11/2026, 18:00:50',
      occurredAt: '2026-11-26T23:00:50.000Z',
    });
  });

  it('GET /events ordena por instante real, del mas antiguo al mas reciente', async () => {
    const events = (await service.findAll()) as Row[];

    expect(events.map((event) => event.occurredAt)).toEqual([
      '2026-05-05T19:21:04.000Z',
      '2026-05-05T19:21:45.000Z',
      '2026-05-05T19:25:00.000Z',
      '2026-11-26T23:00:50.000Z',
      '2026-11-28T21:14:07.494Z',
    ]);
  });

  it.each(['findBySource', 'findByEntity'] as const)(
    '%s tambien devuelve occurredAt en UTC ISO',
    async (method) => {
      const events = (await service[method]('x')) as Row[];

      expect(
        events.every((event) => ISO_UTC.test(String(event.occurredAt))),
      ).toBe(true);
    },
  );
});
