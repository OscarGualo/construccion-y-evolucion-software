/**
 * Reglas para identificadores de sistema (`source`) y entidad (`entity`).
 * Se usan tanto al registrar eventos como al filtrarlos por URL, para que un
 * valor que se puede guardar siempre se pueda consultar y viceversa.
 */
export const IDENTIFIER_PATTERN = /^[A-Za-z0-9._-]+$/;
export const IDENTIFIER_MAX_LENGTH = 50;
export const IDENTIFIER_RULE_MESSAGE = `solo admite letras, numeros, '.', '_' o '-' (1 a ${IDENTIFIER_MAX_LENGTH} caracteres)`;
