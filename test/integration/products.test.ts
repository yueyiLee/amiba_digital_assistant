/**
 * test/integration/products.test.ts — 商品 API 集成测试
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { bootstrapIntegrationTest, type TestCtx } from '../helpers/integration';
import type { TestAppContext } from '../setup';

describe('API /api/products', () => {
  let ctx: TestAppContext;
  let test: TestCtx;

  beforeAll(async () => {
    ({ ctx, test } = await bootstrapIntegrationTest());
  }, 30000);

  afterAll(async () => {
    await teardownAfter(ctx);
  });

  it('GET / 返回当前用户的商品', async () => {
    const res = await test.request.get('/api/products')
      .set('Authorization', `Bearer ${test.token}`);
    expect(res.status).toBe(200);
    expect(res.body.length).toBe(20);
  });

  it('POST / 缺少名称返回 400', async () => {
    const res = await test.request.post('/api/products')
      .set('Authorization', `Bearer ${test.token}`)
      .send({ category1: '上衣' });
    expect(res.status).toBe(400);
  });

  it('POST / 缺少一级分类返回 400', async () => {
    const res = await test.request.post('/api/products')
      .set('Authorization', `Bearer ${test.token}`)
      .send({ name: 'X' });
    expect(res.status).toBe(400);
  });

  it('POST / 创建商品（含初始库存）', async () => {
    const res = await test.request.post('/api/products')
      .set('Authorization', `Bearer ${test.token}`)
      .send({
        name: 'API新增商品', category1: '上衣', initial_stock: 50,
        purchase_price: 30, sale_price: 80,
      });
    expect(res.status).toBe(200);
    expect(res.body.id).toBeGreaterThan(0);
  });

  it('PUT /:id 修改商品', async () => {
    const res = await test.request.put(`/api/products/${test.data.productIds[0]}`)
      .set('Authorization', `Bearer ${test.token}`)
      .send({ sale_price: 199 });
    expect(res.status).toBe(200);
  });

  it('PUT /:id 不存在返回 404', async () => {
    const res = await test.request.put('/api/products/9999999')
      .set('Authorization', `Bearer ${test.token}`)
      .send({ name: 'x' });
    expect(res.status).toBe(404);
  });

  it('DELETE /:id 删除商品', async () => {
    const r = await test.request.post('/api/products')
      .set('Authorization', `Bearer ${test.token}`)
      .send({ name: '待删', category1: '上衣' });
    const res = await test.request.delete(`/api/products/${r.body.id}`)
      .set('Authorization', `Bearer ${test.token}`);
    expect(res.status).toBe(200);
  });

  describe('跨用户隔离', () => {
    it('otherUid 看不到主用户的商品（空列表）', async () => {
      const res = await test.request.get('/api/products')
        .set('Authorization', `Bearer ${test.otherToken}`);
      expect(res.status).toBe(200);
      expect(res.body.length).toBe(0);
    });

    it('otherUid 无法修改主用户的商品（404）', async () => {
      const res = await test.request.put(`/api/products/${test.data.productIds[0]}`)
        .set('Authorization', `Bearer ${test.otherToken}`)
        .send({ sale_price: 999 });
      expect(res.status).toBe(404);
    });

    it('otherUid 无法删除主用户的商品（404）', async () => {
      const res = await test.request.delete(`/api/products/${test.data.productIds[0]}`)
        .set('Authorization', `Bearer ${test.otherToken}`);
      expect(res.status).toBe(404);
    });
  });
});

async function teardownAfter(c: TestAppContext): Promise<void> {
  const { teardownTestApp } = await import('../setup');
  await teardownTestApp(c);
}