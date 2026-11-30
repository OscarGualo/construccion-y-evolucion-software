import { ValidationPipe } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { BodyTooLargeFilter } from './common/filters/body-too-large.filter';

/** Un evento ocupa pocos KB; cuerpos mayores se rechazan con 413. */
export const MAX_BODY_SIZE = '16kb';

/**
 * Configuracion global compartida por main.ts y las pruebas e2e, para que
 * las pruebas ejerciten exactamente las mismas reglas que produccion.
 */
export function configureApp(app: NestExpressApplication): void {
  app.useBodyParser('json', { limit: MAX_BODY_SIZE });
  // whitelist: descarta propiedades que no estan en el DTO
  app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
  app.useGlobalFilters(
    new BodyTooLargeFilter(app.get(HttpAdapterHost).httpAdapter),
  );
}
