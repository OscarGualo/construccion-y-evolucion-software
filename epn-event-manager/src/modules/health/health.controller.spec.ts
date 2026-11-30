import { ServiceUnavailableException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { HealthController } from './health.controller';

const fakeDataSource = (isInitialized: boolean, query: jest.Mock) =>
  ({ isInitialized, query }) as unknown as DataSource;

describe('HealthController (preventivo)', () => {
  it('responde ok cuando la base de datos contesta', async () => {
    const query = jest.fn().mockResolvedValue([{ 1: 1 }]);
    const controller = new HealthController(fakeDataSource(true, query));

    await expect(controller.check()).resolves.toMatchObject({
      status: 'ok',
      database: 'up',
    });
    expect(query).toHaveBeenCalledWith('SELECT 1');
  });

  it('responde 503 cuando la consulta a la base falla', async () => {
    const query = jest.fn().mockRejectedValue(new Error('SQLITE_CANTOPEN'));
    const controller = new HealthController(fakeDataSource(true, query));

    await expect(controller.check()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('responde 503 cuando la conexion no esta inicializada', async () => {
    const query = jest.fn();
    const controller = new HealthController(fakeDataSource(false, query));

    await expect(controller.check()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(query).not.toHaveBeenCalled();
  });
});
