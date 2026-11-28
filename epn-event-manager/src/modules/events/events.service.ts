import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, ObjectLiteral, Repository } from 'typeorm';
import { CreateEventDto } from './dto/create-event.dto';
import { CreateEventEntity } from '../../database/entities/create-event.entity';
import { UpdateEventEntity } from '../../database/entities/update-event.entity';
import { DeleteEventEntity } from '../../database/entities/delete-event.entity';
import { QueryEventEntity } from '../../database/entities/query-event.entity';

export type EventTable =
  | 'create_events'
  | 'update_events'
  | 'delete_events'
  | 'query_events';

export type TaggedEvent = ObjectLiteral & { _table: EventTable };

export interface HubStats {
  create: number;
  update: number;
  delete: number;
  query: number;
  total: number;
  bySource: Record<string, number>;
}

@Injectable()
export class EventsService {
  constructor(
    @InjectRepository(CreateEventEntity)
    private readonly createRepo: Repository<CreateEventEntity>,
    @InjectRepository(UpdateEventEntity)
    private readonly updateRepo: Repository<UpdateEventEntity>,
    @InjectRepository(DeleteEventEntity)
    private readonly deleteRepo: Repository<DeleteEventEntity>,
    @InjectRepository(QueryEventEntity)
    private readonly queryRepo: Repository<QueryEventEntity>,
  ) {}

  async registerEvent(dto: CreateEventDto): Promise<{ ok: boolean }> {
    const action = (dto.action ?? '').toUpperCase();
    const payloadStr = JSON.stringify(dto.payload ?? {});
    // Fecha guardada en formato local, no UTC (debilidad intencional)
    const localDate = new Date().toLocaleString();

    if (action === 'CREATE') {
      const ev = this.createRepo.create({
        source: dto.source,
        entity: dto.entity,
        action: dto.action,
        title: dto.title,
        description: dto.description,
        payload: payloadStr,
        recorded_at: localDate,
      });
      await this.createRepo.save(ev);
      return { ok: true };
    }

    if (action === 'UPDATE') {
      const ev = this.updateRepo.create({
        source: dto.source,
        entity: dto.entity,
        action: dto.action,
        title: dto.title,
        description: dto.description,
        payload: payloadStr,
        timestamp: localDate,
      });
      await this.updateRepo.save(ev);
      return { ok: true };
    }

    if (action === 'DELETE') {
      const ev = this.deleteRepo.create({
        source: dto.source,
        entity: dto.entity,
        action: dto.action,
        title: dto.title,
        payload: payloadStr,
        createdAt: localDate,
      });
      await this.deleteRepo.save(ev);
      return { ok: true };
    }

    if (action === 'QUERY') {
      const ev = this.queryRepo.create({
        source: dto.source,
        entity: dto.entity,
        action: dto.action,
        title: dto.title,
        description: dto.description,
        payload: payloadStr,
        event_date: localDate,
      });
      await this.queryRepo.save(ev);
      return { ok: true };
    }

    return { ok: false };
  }

  /**
   * Las 4 tablas del hub. El diseno de una tabla por operacion es un anti
   * patron intencional del taller: se conserva, pero se recorre desde un
   * unico lugar en vez de repetir 4 consultas en cada metodo.
   */
  private get tables(): {
    name: EventTable;
    repo: Repository<ObjectLiteral>;
  }[] {
    return [
      { name: 'create_events', repo: this.createRepo },
      { name: 'update_events', repo: this.updateRepo },
      { name: 'delete_events', repo: this.deleteRepo },
      { name: 'query_events', repo: this.queryRepo },
    ];
  }

  /**
   * Consulta las 4 tablas en paralelo (Promise.all) y etiqueta cada fila con
   * su tabla de origen en `_table`, para que todos los endpoints de consulta
   * devuelvan la misma forma.
   */
  private async findInAllTables(
    where?: FindOptionsWhere<ObjectLiteral>,
  ): Promise<TaggedEvent[]> {
    const perTable = await Promise.all(
      this.tables.map(async ({ name, repo }) => {
        const rows = where ? await repo.findBy(where) : await repo.find();
        return rows.map((row) => ({ ...row, _table: name }));
      }),
    );
    return perTable.flat();
  }

  async findAll(): Promise<object[]> {
    const merged = await this.findInAllTables();

    // Ordena lexicograficamente por strings de fecha heterogeneos (incorrecto)
    merged.sort((a, b) => {
      const ra = a as unknown as Record<string, string>;
      const rb = b as unknown as Record<string, string>;
      const ta =
        ra.recorded_at ?? ra.timestamp ?? ra.createdAt ?? ra.event_date ?? '';
      const tb =
        rb.recorded_at ?? rb.timestamp ?? rb.createdAt ?? rb.event_date ?? '';
      return ta.localeCompare(tb);
    });

    return merged;
  }

  async findBySource(source: string): Promise<object[]> {
    return this.findInAllTables({ source });
  }

  async findByEntity(entity: string): Promise<object[]> {
    // Incidencia preventiva: parametro entity usado directamente sin sanitizar
    return this.findInAllTables({ entity });
  }

  async getStats(): Promise<HubStats> {
    // Los conteos y la agregacion por source se resuelven en la base de datos
    // (COUNT / GROUP BY) y en paralelo, sin cargar filas en memoria.
    const [counts, perTableBySource] = await Promise.all([
      Promise.all(this.tables.map(({ repo }) => repo.count())),
      Promise.all(this.tables.map(({ repo }) => this.countBySource(repo))),
    ]);
    const [createCount, updateCount, deleteCount, queryCount] = counts;

    const bySource: Record<string, number> = {};
    for (const rows of perTableBySource) {
      for (const { source, count } of rows) {
        const key = source ?? '(sin source)';
        bySource[key] = (bySource[key] ?? 0) + Number(count);
      }
    }

    return {
      create: createCount,
      update: updateCount,
      delete: deleteCount,
      query: queryCount,
      total: createCount + updateCount + deleteCount + queryCount,
      bySource,
    };
  }

  private countBySource(
    repo: Repository<ObjectLiteral>,
  ): Promise<{ source: string | null; count: number | string }[]> {
    return repo
      .createQueryBuilder('e')
      .select('e.source', 'source')
      .addSelect('COUNT(*)', 'count')
      .groupBy('e.source')
      .getRawMany();
  }
}
