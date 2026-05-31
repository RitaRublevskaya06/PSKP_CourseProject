/**
 * Дымовые тесты API без обращения к SQL Server (валидация, публичные ответы, 401/404).
 * Запуск: npm test
 */
const request = require('supertest');
const app = require('../src/app');

describe('API smoke (без БД)', () => {
  test('GET /api/public/hotel-info — 200 и тело', async () => {
    const res = await request(app).get('/api/public/hotel-info').expect(200);
    expect(res.body).toMatchObject({
      name: expect.any(String),
      description: expect.any(String),
    });
    expect(Array.isArray(res.body.rules)).toBe(true);
  });

  test('GET /api/client/pets без Authorization — 401', async () => {
    const res = await request(app).get('/api/client/pets').expect(401);
    expect(res.body).toHaveProperty('error');
  });

  test('GET /api/auth/me с невалидным JWT — 401', async () => {
    await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid.jwt.token')
      .expect(401);
  });

  test('GET /api/meta/roles — 200 и константы ролей', async () => {
    const res = await request(app).get('/api/meta/roles').expect(200);
    expect(res.body).toMatchObject({
      GUEST: 1,
      CLIENT: 2,
      EMPLOYEE: 3,
      ADMIN: 4,
    });
  });

  test('POST /api/auth/login без email/password — 400', async () => {
    const res = await request(app).post('/api/auth/login').send({}).expect(400);
    expect(res.body).toHaveProperty('error');
  });

  test('POST /api/auth/register без обязательных полей — 400', async () => {
    const res = await request(app).post('/api/auth/register').send({}).expect(400);
    expect(res.body.error).toMatch(/email|пароль|ФИО/i);
  });

  test('POST /api/auth/register с неверным телефоном — 400 (до обращения к БД)', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        email: 'newuser@example.com',
        password: 'Password123',
        fullName: 'Иванов Иван Иванович',
        phone: '123',
      })
      .expect(400);
    expect(res.body.error).toMatch(/телефон|375/i);
  });

  test('GET /api/unknown-route-xyz — 404 JSON', async () => {
    const res = await request(app).get('/api/unknown-route-xyz').expect(404);
    expect(res.body).toMatchObject({ error: 'Not found' });
  });

  test('POST /api/client/bookings/search без токена — 401', async () => {
    await request(app)
      .post('/api/client/bookings/search')
      .send({
        checkInDate: '2026-06-01',
        checkOutDate: '2026-06-05',
        petTypeId: 1,
      })
      .expect(401);
  });

  test('GET /api/admin/rooms без токена — 401', async () => {
    await request(app).get('/api/admin/rooms').expect(401);
  });
});
