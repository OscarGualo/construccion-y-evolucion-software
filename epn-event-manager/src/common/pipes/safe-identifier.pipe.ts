import {
  ArgumentMetadata,
  BadRequestException,
  Injectable,
  PipeTransform,
} from '@nestjs/common';
import {
  IDENTIFIER_MAX_LENGTH,
  IDENTIFIER_PATTERN,
  IDENTIFIER_RULE_MESSAGE,
} from '../identifier';

/**
 * Valida y normaliza parametros de ruta como `:source` y `:entity` antes de
 * que lleguen al servicio. Equivale a `@PathVariable @Pattern(...)` con
 * `@Validated` en Spring.
 */
@Injectable()
export class SafeIdentifierPipe implements PipeTransform<unknown, string> {
  transform(value: unknown, metadata: ArgumentMetadata): string {
    const clean = typeof value === 'string' ? value.trim() : '';

    if (
      clean.length === 0 ||
      clean.length > IDENTIFIER_MAX_LENGTH ||
      !IDENTIFIER_PATTERN.test(clean)
    ) {
      const name = metadata.data ?? 'parametro';
      throw new BadRequestException(`${name} ${IDENTIFIER_RULE_MESSAGE}`);
    }

    return clean;
  }
}
