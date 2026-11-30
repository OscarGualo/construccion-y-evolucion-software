import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { EventsService } from './events.service';
import { CreateEventDto } from './dto/create-event.dto';
import { CreateEventEntity } from '../../database/entities/create-event.entity';
import { UpdateEventEntity } from '../../database/entities/update-event.entity';
import { DeleteEventEntity } from '../../database/entities/delete-event.entity';
import { QueryEventEntity } from '../../database/entities/query-event.entity';

// Repositorio falso (equivalente a un @Mock de Mockito en Java)
const mockRepo = () => ({
  create: jest.fn((data: object) => data),
  save: jest.fn((entity: object) => Promise.resolve(entity)),
});

describe('EventsService - registerEvent', () => {
  let service: EventsService;
  let createRepo: ReturnType<typeof mockRepo>;
  let updateRepo: ReturnType<typeof mockRepo>;
  let deleteRepo: ReturnType<typeof mockRepo>;
  let queryRepo: ReturnType<typeof mockRepo>;

  const baseDto = (action: string): CreateEventDto => ({
    source: 'crud-planetas',
    entity: 'planet',
    action,
    title: 'Evento de prueba',
    description: 'Descripcion de prueba',
    payload: { id: 1, name: 'Marte' },
  });

  beforeEach(async () => {
    createRepo = mockRepo();
    updateRepo = mockRepo();
    deleteRepo = mockRepo();
    queryRepo = mockRepo();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EventsService,
        {
          provide: getRepositoryToken(CreateEventEntity),
          useValue: createRepo,
        },
        {
          provide: getRepositoryToken(UpdateEventEntity),
          useValue: updateRepo,
        },
        {
          provide: getRepositoryToken(DeleteEventEntity),
          useValue: deleteRepo,
        },
        { provide: getRepositoryToken(QueryEventEntity), useValue: queryRepo },
      ],
    }).compile();

    service = module.get(EventsService);
  });

  // Prueba del defecto corregido
  it('DELETE: debe persistir el evento en delete_events', async () => {
    const result = await service.registerEvent(baseDto('DELETE'));

    expect(result).toEqual({ ok: true });
    expect(deleteRepo.create).toHaveBeenCalledTimes(1);
    expect(deleteRepo.save).toHaveBeenCalledTimes(1);
    expect(deleteRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        source: 'crud-planetas',
        entity: 'planet',
        action: 'DELETE',
        payload: JSON.stringify({ id: 1, name: 'Marte' }),
      }),
    );
  });

  it('delete (minusculas): tambien debe persistirse', async () => {
    await service.registerEvent(baseDto('delete'));
    expect(deleteRepo.save).toHaveBeenCalledTimes(1);
  });

  // Pruebas de regresion: las demas acciones siguen funcionando igual
  it.each([
    ['CREATE', () => createRepo],
    ['UPDATE', () => updateRepo],
    ['QUERY', () => queryRepo],
  ])('%s: debe persistir en su tabla', async (action, repo) => {
    const result = await service.registerEvent(baseDto(action));

    expect(result).toEqual({ ok: true });
    expect(repo().save).toHaveBeenCalledTimes(1);
  });

  it('accion desconocida: devuelve ok=false y no guarda nada', async () => {
    const result = await service.registerEvent(baseDto('LOGIN'));

    expect(result).toEqual({ ok: false });
    for (const repo of [createRepo, updateRepo, deleteRepo, queryRepo]) {
      expect(repo.save).not.toHaveBeenCalled();
    }
  });
});
