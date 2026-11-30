# Mantenimientos realizados - EPN Event Manager

## Ramas

| Rama | Contenido |
|---|---|
| `main` | Codigo base del taller, sin cambios. |
| `antes-adaptativo` | `main` + mantenimientos correctivo, perfectivo y preventivo. Es el estado **antes** del mantenimiento adaptativo. |
| `despues-adaptativo` | Parte de `antes-adaptativo`; aqui se implementa el mantenimiento adaptativo (estado **despues**). |

Para ver solo el cambio adaptativo: comparar `antes-adaptativo...despues-adaptativo` en GitHub.

Cada mantenimiento esta en su propio commit (`fix(correctivo)`, `refactor(perfectivo)`, `feat(preventivo)`), por lo que `git show <commit>` muestra exactamente su cambio.

## Verificacion

```bash
cd epn-event-manager
npm install
npm run lint        # 0 errores
npm test            # pruebas unitarias
npm run test:e2e    # pruebas e2e (solo lecturas y peticiones invalidas: no escriben en db/events.sqlite)
```

---

## 1. Correctivo - DELETE no se guardaba

- **Endpoint:** `POST /events`
- **Problema:** con `action: "DELETE"` la API respondia `{ "ok": true }`, pero el evento no aparecia en `GET /events` ni en `delete_events`.
- **Causa:** en `EventsService.registerEvent` se creaba la entidad con `deleteRepo.create(...)` pero nunca se llamaba a `deleteRepo.save(...)`.
- **Solucion:** guardar la entidad antes de responder.
- **Clasificacion:** correctivo, porque corrige un fallo funcional observable en tiempo de ejecucion.
- **Evidencia:** `events.service.spec.ts` prueba que DELETE (mayusculas y minusculas) llama a `save` una vez, con pruebas de regresion para CREATE, UPDATE, QUERY y acciones desconocidas.

## 2. Perfectivo - estadisticas incompletas y consultas duplicadas

- **Endpoints:** `GET /stats`, `GET /events`, `GET /events/source/:source`, `GET /events/entity/:entity`
- **Problema:**
  - `/stats` ignoraba `query_events`: el total era incorrecto y no habia ningun desglose para analizar la actividad.
  - Las 4 consultas por tabla estaban copiadas a mano en cada metodo (12 llamadas repetidas), se ejecutaban una tras otra, y solo `GET /events` indicaba de que tabla venia cada fila.
- **Solucion:**
  - `/stats` cuenta las 4 tablas y agrega `bySource` (eventos por sistema origen) usando `COUNT`/`GROUP BY` en la base y en paralelo.
  - Un solo helper `findInAllTables()` recorre las 4 tablas con `Promise.all` y etiqueta cada fila con `_table`, en los 3 endpoints de consulta.
  - Se mantiene el anti patron de 4 tablas exigido por el taller.
- **Clasificacion:** perfectivo, porque mejora la organizacion interna y la capacidad de reporte sin cambiar el contrato de registro.
- **Evidencia (misma base de datos):**

  | | Antes | Despues |
  |---|---|---|
  | `GET /stats` | `{"create":4,"update":2,"delete":2,"total":8}` | `{"create":4,"update":2,"delete":2,"query":3,"total":11,"bySource":{"crud-planetas":10,"prueba-correctivo":1}}` |
  | `_table` en `/events/source/...` | no | si |

  Pruebas: `events.service.queries.spec.ts`.

## 3. Preventivo - entradas sin validar y health falso

- **Endpoints:** `POST /events`, `GET /events/entity/:entity`, `GET /events/source/:source`, `GET /health`
- **Problema:** el DTO no tenia validaciones, los parametros de URL llegaban al servicio sin revisar, `/health` respondia `ok` aunque la base de datos estuviera caida, y un cuerpo demasiado grande dejaba una traza ERROR en el log por cada peticion.
- **Solucion:**
  - `CreateEventDto` con `class-validator` y `ValidationPipe` global (`whitelist`):
    - campos obligatorios y `action` restringida a CREATE/UPDATE/DELETE/QUERY;
    - longitud maxima de `source` y `entity` (50), `title` (100) y `description` (500);
    - `payload` debe ser un objeto.
  - `SafeIdentifierPipe` valida `:source` y `:entity` con la misma regla que el DTO.
  - `/health` ejecuta `SELECT 1` y responde **503** si la base no responde.
  - Cuerpo JSON limitado a 16 KB; `BodyTooLargeFilter` responde **413** con un mensaje claro y sin traza ERROR.
- **Clasificacion:** preventivo, porque reduce el riesgo de fallos futuros (datos basura o enormes en la base, monitoreo que no detecta caidas, log inundado) antes de que ocurran en produccion.
- **Evidencia:**

  | Peticion | Antes | Despues |
  |---|---|---|
  | `POST /events` con `{}` | 201 `{"ok":false}` | 400 con la lista de campos invalidos |
  | `POST` con `action: "LOGIN"` | 201 `{"ok":false}` | 400 `action debe ser CREATE, UPDATE, DELETE o QUERY` |
  | `POST` con `title` de 500 caracteres | 201, se guardaba | 400 |
  | `POST` de 200 KB | 413 + traza ERROR en el log | 413 `El cuerpo de la peticion supera el limite de 16384 bytes`, sin ERROR |
  | `GET /events/entity/planet' OR '1'='1` | 200 `[]` | 400 |
  | `GET /health` | `{"status":"ok"}` sin revisar la base | `{"status":"ok","database":"up"}` o 503 |
  | `POST` valido de la guia (4 acciones) | 201 `{"ok":true}` | 201 `{"ok":true}` (los clientes siguen integrandose) |

  Pruebas: `create-event.dto.spec.ts`, `safe-identifier.pipe.spec.ts`, `health.controller.spec.ts`, `test/app.e2e-spec.ts`.

## 4. Adaptativo - pendiente (rama `despues-adaptativo`)

Se documentara al implementarlo.

---

## Ajustes de herramientas (no son mantenimiento del hub)

- `npm run lint` fallaba con 467 errores que eran solo saltos de linea CRLF de Windows: se configuro `"endOfLine": "auto"` en `.prettierrc`.
- La prueba e2e esperaba `GET /` ("Hello World!"), que no existe porque `AppController` no esta registrado en `AppModule`: ahora prueba los endpoints reales.
