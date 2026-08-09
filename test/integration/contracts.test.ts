/**
 * test/integration/contracts.test.ts — 合同/服务 API 集成测试
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { bootstrapIntegrationTest, type TestCtx } from '../helpers/integration';
import { teardownTestApp, type TestAppContext } from '../setup';

describe('API /api/contracts + /api/services', () => {
  let ctx: TestAppContext;
  let test: TestCtx;

  beforeAll(async () => {
    ({ ctx, test } = await bootstrapIntegrationTest());
  }, 30000);

  afterAll(async () => {
    await teardownTestApp(ctx);
  });

  describe('contracts', () => {
    it('GET / 返回合同列表（含 items/services/display_name）', async () => {
      const res = await test.request.get('/api/contracts')
        .set('Authorization', `Bearer ${test.token}`);
      expect(res.status).toBe(200);
      expect(res.body.length).toBeGreaterThanOrEqual(12);
      const c = res.body[0];
      expect(c.items).toBeDefined();
      expect(c.services).toBeDefined();
      expect(c.display_name).toBeDefined();
    });

    it('GET /contracts/suggest 返回推荐列表', async () => {
      const res = await test.request.get('/api/contracts/suggest?direction=sale')
        .set('Authorization', `Bearer ${test.token}`);
      expect(res.status).toBe(200);
      expect(res.body.length).toBeGreaterThanOrEqual(8);
      res.body.forEach((c: any) => {
        expect(c.display_name).toBeDefined();
        expect(c.direction).toBe('sale');
      });
    });

    it('POST / 创建合同（带 items 和 services）', async () => {
      const res = await test.request.post('/api/contracts')
        .set('Authorization', `Bearer ${test.token}`)
        .send({
          customer_id: test.data.customerIds[0],
          date: '2026-08-01',
          direction: 'sale',
          status: '进行中',
          items: [
            { product_id: test.data.productIds[0], quantity: 10, actual_price: 50 },
            { product_id: test.data.productIds[1], quantity: 5, actual_price: 80 },
          ],
          services: [
            { service_id: test.data.serviceIds[0], amount: 200 },
          ],
        });
      expect(res.status).toBe(200);
      expect(res.body.id).toBeGreaterThan(0);
    });

    it('POST / 缺客户返回 400', async () => {
      const res = await test.request.post('/api/contracts')
        .set('Authorization', `Bearer ${test.token}`)
        .send({ date: '2026-08-01' });
      expect(res.status).toBe(400);
    });

    it('POST / 客户不存在返回 400', async () => {
      const res = await test.request.post('/api/contracts')
        .set('Authorization', `Bearer ${test.token}`)
        .send({ customer_id: 9999999, date: '2026-08-01' });
      expect(res.status).toBe(400);
    });

    it('PUT /:id 更新合同', async () => {
      const r = await test.request.post('/api/contracts')
        .set('Authorization', `Bearer ${test.token}`)
        .send({ customer_id: test.data.customerIds[0], date: '2026-08-01' });
      const res = await test.request.put(`/api/contracts/${r.body.id}`)
        .set('Authorization', `Bearer ${test.token}`)
        .send({ status: '已完成', note: '修改后' });
      expect(res.status).toBe(200);
    });

    it('PUT /:id 不存在返回 404', async () => {
      const res = await test.request.put('/api/contracts/9999999')
        .set('Authorization', `Bearer ${test.token}`)
        .send({ status: 'X' });
      expect(res.status).toBe(404);
    });

    it('DELETE /:id 删除合同（级联明细/服务）', async () => {
      const r = await test.request.post('/api/contracts')
        .set('Authorization', `Bearer ${test.token}`)
        .send({ customer_id: test.data.customerIds[0], date: '2026-08-01' });
      const res = await test.request.delete(`/api/contracts/${r.body.id}`)
        .set('Authorization', `Bearer ${test.token}`);
      expect(res.status).toBe(200);
    });
  });

  describe('services', () => {
    it('GET / 返回服务列表', async () => {
      const res = await test.request.get('/api/services')
        .set('Authorization', `Bearer ${test.token}`);
      expect(res.status).toBe(200);
      expect(res.body.length).toBe(8);
    });

    it('GET /?q=染 模糊搜索', async () => {
      const res = await test.request.get('/api/services?q=染')
        .set('Authorization', `Bearer ${test.token}`);
      res.body.forEach((s: any) => expect(s.name.includes('染')).toBe(true));
    });

    it('POST / 创建', async () => {
      const res = await test.request.post('/api/services')
        .set('Authorization', `Bearer ${test.token}`)
        .send({ name: '新服务', reference_cost: 100 });
      expect(res.status).toBe(200);
    });

    it('POST / 重复返回 400', async () => {
      const res = await test.request.post('/api/services')
        .set('Authorization', `Bearer ${test.token}`)
        .send({ name: '染色服务' });
      expect(res.status).toBe(400);
    });

    it('PUT /:id 修改', async () => {
      const r = await test.request.post('/api/services')
        .set('Authorization', `Bearer ${test.token}`)
        .send({ name: '改名服务' });
      const res = await test.request.put(`/api/services/${r.body.id}`)
        .set('Authorization', `Bearer ${test.token}`)
        .send({ name: '改名后', reference_cost: 200 });
      expect(res.status).toBe(200);
    });

    it('DELETE /:id 删除', async () => {
      const r = await test.request.post('/api/services')
        .set('Authorization', `Bearer ${test.token}`)
        .send({ name: '待删' });
      const res = await test.request.delete(`/api/services/${r.body.id}`)
        .set('Authorization', `Bearer ${test.token}`);
      expect(res.status).toBe(200);
    });
  });

  describe('跨用户隔离', () => {
    it('otherUid 看不到主用户的合同（空列表）', async () => {
      const res = await test.request.get('/api/contracts')
        .set('Authorization', `Bearer ${test.otherToken}`);
      expect(res.status).toBe(200);
      expect(res.body.length).toBe(0);
    });

    it('otherUid 无法更新主用户的合同（404）', async () => {
      const res = await test.request.put(`/api/contracts/${test.data.contractIds[0]}`)
        .set('Authorization', `Bearer ${test.otherToken}`)
        .send({ status: '已完成' });
      expect(res.status).toBe(404);
    });

    it('otherUid 无法删除主用户的合同（404）', async () => {
      const res = await test.request.delete(`/api/contracts/${test.data.contractIds[0]}`)
        .set('Authorization', `Bearer ${test.otherToken}`);
      expect(res.status).toBe(404);
    });

    it('otherUid 看不到主用户的服务（空列表）', async () => {
      const res = await test.request.get('/api/services')
        .set('Authorization', `Bearer ${test.otherToken}`);
      expect(res.status).toBe(200);
      expect(res.body.length).toBe(0);
    });
  });
});