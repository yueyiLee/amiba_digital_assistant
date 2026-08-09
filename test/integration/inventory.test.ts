/**
 * test/integration/inventory.test.ts — 库存 API 集成测试
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { bootstrapIntegrationTest, type TestCtx } from '../helpers/integration';
import { teardownTestApp, type TestAppContext } from '../setup';

describe('API /api/inventory', () => {
  let ctx: TestAppContext;
  let test: TestCtx;

  beforeAll(async () => {
    ({ ctx, test } = await bootstrapIntegrationTest());
  }, 30000);

  afterAll(async () => {
    await teardownTestApp(ctx);
  });

  it('GET / 返回库存列表', async () => {
    const res = await test.request.get('/api/inventory')
      .set('Authorization', `Bearer ${test.token}`);
    expect(res.status).toBe(200);
    expect(res.body.length).toBe(20);
  });

  it('POST / 缺少商品 ID 返回 400', async () => {
    const res = await test.request.post('/api/inventory')
      .set('Authorization', `Bearer ${test.token}`)
      .send({ quantity: 10 });
    expect(res.status).toBe(400);
  });

  it('POST / 缺少数量返回 400', async () => {
    const res = await test.request.post('/api/inventory')
      .set('Authorization', `Bearer ${test.token}`)
      .send({ product_id: 1 });
    expect(res.status).toBe(400);
  });

  it('POST / 商品不存在返回 404', async () => {
    const res = await test.request.post('/api/inventory')
      .set('Authorization', `Bearer ${test.token}`)
      .send({ product_id: 9999999, quantity: 10 });
    expect(res.status).toBe(404);
  });

  it('POST / 已有库存则更新', async () => {
    const res = await test.request.post('/api/inventory')
      .set('Authorization', `Bearer ${test.token}`)
      .send({ product_id: test.data.productIds[0], quantity: 999, avg_price: 50 });
    expect(res.status).toBe(200);
    expect(res.body.updated).toBe(true);
  });

  it('POST / 新商品则创建', async () => {
    // 先创建一个没有库存的商品
    const r = await test.request.post('/api/products')
      .set('Authorization', `Bearer ${test.token}`)
      .send({ name: '无库存商品', category1: '上衣', initial_stock: 0 });
    const res = await test.request.post('/api/inventory')
      .set('Authorization', `Bearer ${test.token}`)
      .send({ product_id: r.body.id, quantity: 50, avg_price: 10 });
    expect(res.status).toBe(200);
  });

  describe('跨用户隔离', () => {
    it('otherUid 看不到主用户的库存（空列表）', async () => {
      const res = await test.request.get('/api/inventory')
        .set('Authorization', `Bearer ${test.otherToken}`);
      expect(res.status).toBe(200);
      expect(res.body.length).toBe(0);
    });

    it('otherUid 无法为主用户商品更新库存（404）', async () => {
      const res = await test.request.post('/api/inventory')
        .set('Authorization', `Bearer ${test.otherToken}`)
        .send({ product_id: test.data.productIds[0], quantity: 999 });
      expect(res.status).toBe(404);
    });
  });
});