import { ArgumentsHost, Catch, PayloadTooLargeException } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';

interface BodyParserError {
  type?: string;
  limit?: number;
}

/**
 * body-parser lanza su propio error (no es una HttpException) cuando el cuerpo
 * supera el limite. Nest respondia 413, pero registraba una traza ERROR por
 * cada peticion, de modo que un cliente podia inundar el log. Este filtro lo
 * traduce a PayloadTooLargeException y delega el resto al filtro por defecto
 * (similar a un @ControllerAdvice con @ExceptionHandler en Spring).
 */
@Catch()
export class BodyTooLargeFilter extends BaseExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const err = exception as BodyParserError | null | undefined;

    if (err?.type === 'entity.too.large') {
      super.catch(
        new PayloadTooLargeException(
          `El cuerpo de la peticion supera el limite de ${err.limit} bytes`,
        ),
        host,
      );
      return;
    }

    super.catch(exception, host);
  }
}
