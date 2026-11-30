import {
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import {
  IDENTIFIER_MAX_LENGTH,
  IDENTIFIER_PATTERN,
  IDENTIFIER_RULE_MESSAGE,
} from '../../../common/identifier';

export const TITLE_MAX_LENGTH = 100;
export const DESCRIPTION_MAX_LENGTH = 500;

/**
 * Contrato de POST /events. Las validaciones las aplica el ValidationPipe
 * global (equivalente a @Valid + Bean Validation en Spring).
 */
export class CreateEventDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(IDENTIFIER_MAX_LENGTH)
  @Matches(IDENTIFIER_PATTERN, {
    message: `source ${IDENTIFIER_RULE_MESSAGE}`,
  })
  source: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(IDENTIFIER_MAX_LENGTH)
  @Matches(IDENTIFIER_PATTERN, {
    message: `entity ${IDENTIFIER_RULE_MESSAGE}`,
  })
  entity: string;

  @IsString()
  @Matches(/^(create|update|delete|query)$/i, {
    message: 'action debe ser CREATE, UPDATE, DELETE o QUERY',
  })
  action: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(TITLE_MAX_LENGTH)
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(DESCRIPTION_MAX_LENGTH)
  description?: string;

  @IsOptional()
  @IsObject()
  payload?: Record<string, unknown>;
}
