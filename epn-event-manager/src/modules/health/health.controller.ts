import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { nowUtc } from '../../common/dates';

@Controller('health')
export class HealthController {
  constructor(private readonly dataSource: DataSource) {}

  @Get()
  async check() {
    const timestamp = nowUtc();

    if (!(await this.isDatabaseUp())) {
      // 503: el proceso vive, pero el hub no puede registrar ni consultar eventos
      throw new ServiceUnavailableException({
        status: 'error',
        database: 'down',
        timestamp,
      });
    }

    return { status: 'ok', database: 'up', timestamp };
  }

  private async isDatabaseUp(): Promise<boolean> {
    if (!this.dataSource.isInitialized) {
      return false;
    }
    try {
      await this.dataSource.query('SELECT 1');
      return true;
    } catch {
      return false;
    }
  }
}
