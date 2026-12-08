/**
 * End-to-end flow against a real Postgres (DATABASE_URL should point to a TEST database).
 * register -> browse products -> add to cart -> checkout -> list orders
 */
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { DataSource } from 'typeorm';
import { Product } from '../src/database/entities';

describe('Shop flow (e2e)', () => {
  let app: INestApplication;
  let token: string;
  let productId: number;

  beforeAll(async () => {
    if (!/test/.test(process.env.DATABASE_URL ?? '')) {
      throw new Error('E2E tests TRUNCATE tables: DATABASE_URL must point to a *test* database');
    }
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    const ds = app.get(DataSource);
    await ds.query('TRUNCATE order_items, orders, cart_items, products, users RESTART IDENTITY CASCADE');
    const product = await ds.getRepository(Product).save({
      name: 'Test Tee',
      slug: 'test-tee',
      priceCents: 1500,
      stock: 10,
    });
    productId = product.id;
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/health', () =>
    request(app.getHttpServer()).get('/api/health').expect(200, { status: 'ok' }));

  it('registers a user', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({ email: 'buyer@test.dev', name: 'Buyer', password: 'secret1' })
      .expect(201);
    token = res.body.accessToken;
    expect(token).toBeDefined();
  });

  it('lists products and gets one by slug', async () => {
    const list = await request(app.getHttpServer()).get('/api/products').expect(200);
    expect(list.body).toHaveLength(1);
    await request(app.getHttpServer()).get('/api/products/test-tee').expect(200);
    await request(app.getHttpServer()).get('/api/products/nope').expect(404);
  });

  it('rejects cart access without token', () =>
    request(app.getHttpServer()).get('/api/cart').expect(401));

  it('adds to cart and checks out', async () => {
    const cart = await request(app.getHttpServer())
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId, quantity: 2 })
      .expect(201);
    expect(cart.body.totalCents).toBe(3000);

    const order = await request(app.getHttpServer())
      .post('/api/orders/checkout')
      .set('Authorization', `Bearer ${token}`)
      .expect(201);
    expect(order.body.totalCents).toBe(3000);

    const orders = await request(app.getHttpServer())
      .get('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(orders.body).toHaveLength(1);

    const product = await app.get(DataSource).getRepository(Product).findOneByOrFail({ id: productId });
    expect(product.stock).toBe(8);
  });

  it('returns 409 and keeps stock and cart when checkout exceeds stock', async () => {
    await request(app.getHttpServer())
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId, quantity: 9 })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/orders/checkout')
      .set('Authorization', `Bearer ${token}`)
      .expect(409);

    const product = await app.get(DataSource).getRepository(Product).findOneByOrFail({ id: productId });
    expect(product.stock).toBe(8);
    const cart = await request(app.getHttpServer())
      .get('/api/cart')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(cart.body.totalCents).toBe(13500);
    await app.get(DataSource).query('TRUNCATE cart_items RESTART IDENTITY');
  });

  it.each([0, -1, 1.5])('rejects cart quantity %p with 400', async (quantity) => {
    await request(app.getHttpServer())
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId, quantity })
      .expect(400);
  });

  it('refuses checkout with empty cart', () =>
    request(app.getHttpServer())
      .post('/api/orders/checkout')
      .set('Authorization', `Bearer ${token}`)
      .expect(400));
});
