import { Test, TestingModule } from '@nestjs/testing';
import { NestExpressApplication } from '@nestjs/platform-express';
import supertest from 'supertest';
import { AppModule } from './../src/app.module';
import { configureApp } from './../src/app.setup';

// AppController (GET /) no esta registrado en AppModule: el hub solo publica
// los 6 endpoints de la guia.
// Estas pruebas usan la base real (db/events.sqlite), por eso solo envian
// peticiones de lectura o peticiones invalidas que se rechazan antes de
// llegar a la base: no escriben datos.
describe('EPN Event Manager (e2e)', () => {
  let app: NestExpressApplication;
  let http: ReturnType<typeof supertest>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();
    http = supertest(app.getHttpServer());
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /health verifica la base de datos', () => {
    return http
      .get('/health')
      .expect(200)
      .expect((res) => {
        expect(res.body).toMatchObject({ status: 'ok', database: 'up' });
      });
  });

  describe('Regla de fechas UTC ISO 8601 (adaptativo)', () => {
    const ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

    it('GET /health devuelve el timestamp en UTC ISO', () => {
      return http
        .get('/health')
        .expect(200)
        .expect((res) => {
          expect((res.body as { timestamp: string }).timestamp).toMatch(
            ISO_UTC,
          );
        });
    });

    it('GET /events: cada evento trae occurredAt en UTC ISO y en orden', () => {
      return http
        .get('/events')
        .expect(200)
        .expect((res) => {
          const times = (res.body as { occurredAt: string }[]).map(
            (event) => event.occurredAt,
          );
          for (const time of times) expect(time).toMatch(ISO_UTC);
          expect(times).toEqual([...times].sort());
        });
    });
  });

  it('GET /stats suma las 4 tablas en el total', () => {
    return http
      .get('/stats')
      .expect(200)
      .expect((res) => {
        const s = res.body as Record<string, number>;
        expect(s.total).toBe(s.create + s.update + s.delete + s.query);
      });
  });

  describe('POST /events (preventivo)', () => {
    it('rechaza un cuerpo vacio con 400', () => {
      return http.post('/events').send({}).expect(400);
    });

    it('rechaza una accion desconocida con 400', () => {
      return http
        .post('/events')
        .send({ source: 'crud-x', entity: 'x', action: 'LOGIN', title: 't' })
        .expect(400);
    });

    it('rechaza un title demasiado largo con 400', () => {
      return http
        .post('/events')
        .send({
          source: 'crud-x',
          entity: 'x',
          action: 'CREATE',
          title: 'a'.repeat(500),
        })
        .expect(400);
    });

    it('rechaza JSON mal formado con 400', () => {
      return http
        .post('/events')
        .set('Content-Type', 'application/json')
        .send('{"source": ')
        .expect(400);
    });

    it('rechaza un cuerpo mayor al limite con 413', () => {
      return http
        .post('/events')
        .send({
          source: 'crud-x',
          entity: 'x',
          action: 'CREATE',
          title: 't',
          payload: { blob: 'x'.repeat(20_000) },
        })
        .expect(413)
        .expect((res) => {
          expect(res.body).toMatchObject({
            statusCode: 413,
            message: expect.stringContaining('supera el limite') as string,
          });
        });
    });
  });

  it.each(['/events/entity/', '/events/source/'])(
    'GET %s<valor malicioso> responde 400',
    (prefix) => {
      return http
        .get(prefix + encodeURIComponent("planet' OR '1'='1"))
        .expect(400);
    },
  );
});
