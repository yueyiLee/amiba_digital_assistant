/**
 * test/integration/transactions.test.ts — 流水/支出项/支出类型 集成测试
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { bootstrapIntegrationTest, type TestCtx } from '../helpers/integration';
import { teardownTestApp, type TestAppContext } from '../setup';

describe('API /api/transactions', () => {
  let ctx: TestAppContext;
  let test: TestCtx;

  beforeAll(async () => {
    ({ ctx, test } = await bootstrapIntegrationTest());
  }, 30000);

  afterAll(async () => {
    await teardownTestApp(ctx);
  });

  describe('transactions', () => {
    it('GET / 返回全部流水', async () => {
      const res = await test.request.get('/api/transactions')
        .set('Authorization', `Bearer ${test.token}`);
      expect(res.status).toBe(200);
      expect(res.body.length).toBeGreaterThanOrEqual(60);
    });

    it('GET / 按 unit 过滤', async () => {
      const res = await test.request.get('/api/transactions?unit=销售部')
        .set('Authorization', `Bearer ${test.token}`);
      expect(res.status).toBe(200);
      res.body.forEach((t: any) => expect(t.unit).toBe('销售部'));
    });

    it('GET / 按 type 过滤', async () => {
      const res = await test.request.get('/api/transactions?type=销售开单')
        .set('Authorization', `Bearer ${test.token}`);
      expect(res.status).toBe(200);
      res.body.forEach((t: any) => expect(t.type).toBe('销售开单'));
    });

    it('GET / 含 contract_display_name 字段', async () => {
      const res = await test.request.get('/api/transactions')
        .set('Authorization', `Bearer ${test.token}`);
      const hasContract = res.body.find((t: any) => t.contract_id != null);
      expect(hasContract).toBeDefined();
      expect(hasContract.contract_display_name).toBeDefined();
    });

    it('GET / 响应保持下划线字段契约（含关联名称）', async () => {
      const created = await test.request.post('/api/transactions')
        .set('Authorization', `Bearer ${test.token}`)
        .send({
          amount: 888, type: '销售开单', date: '2026-08-01', note: '字段契约',
          customer_id: test.data.customerIds[0],
          product_id: test.data.productIds[0],
          contract_id: test.data.contractIds[0],
        });
      const res = await test.request.get('/api/transactions')
        .set('Authorization', `Bearer ${test.token}`);
      const t = res.body.find((x: any) => x.id === created.body.id);
      expect(t).toBeDefined();
      // 外键/时间戳为下划线命名
      expect(t.customer_id).toBe(test.data.customerIds[0]);
      expect(t.product_id).toBe(test.data.productIds[0]);
      expect(t.contract_id).toBe(test.data.contractIds[0]);
      expect(t.owner_id).toBeGreaterThan(0);
      expect(t.created_at).toBeTruthy();
      // JOIN 出来的客户/商品名称
      expect(typeof t.customer_name).toBe('string');
      expect(t.customer_name.length).toBeGreaterThan(0);
      expect(typeof t.product_name).toBe('string');
      expect(t.product_name.length).toBeGreaterThan(0);
      // 不应再泄漏 Drizzle 查询层的小驼峰字段
      expect(t.customerId).toBeUndefined();
      expect(t.productId).toBeUndefined();
      expect(t.contractId).toBeUndefined();
      expect(t.createdAt).toBeUndefined();
    });

    it('POST / 创建流水（带外键）', async () => {
      const res = await test.request.post('/api/transactions')
        .set('Authorization', `Bearer ${test.token}`)
        .send({
          amount: 1000, type: '销售开单', unit: '销售部',
          customer_id: test.data.customerIds[0],
          product_id: test.data.productIds[0],
          contract_id: test.data.contractIds[0],
          date: '2026-08-01',
        });
      expect(res.status).toBe(200);
      expect(res.body.id).toBeGreaterThan(0);
    });

    it('POST / 缺少 amount 返回 400', async () => {
      const res = await test.request.post('/api/transactions')
        .set('Authorization', `Bearer ${test.token}`)
        .send({ type: '销售开单', date: '2026-08-01' });
      expect(res.status).toBe(400);
    });

    it('POST / 客户不存在返回 400', async () => {
      const res = await test.request.post('/api/transactions')
        .set('Authorization', `Bearer ${test.token}`)
        .send({ amount: 1, type: '销售开单', date: '2026-08-01', customer_id: 9999999 });
      expect(res.status).toBe(400);
    });

    it('PUT /:id 修改流水（金额/备注 + 客户/商品/合同关联）', async () => {
      const r = await test.request.post('/api/transactions')
        .set('Authorization', `Bearer ${test.token}`)
        .send({
          amount: 1, type: '销售开单', date: '2026-08-01',
          customer_id: test.data.customerIds[0],
          product_id: test.data.productIds[0],
          contract_id: test.data.contractIds[0],
        });
      const res = await test.request.put(`/api/transactions/${r.body.id}`)
        .set('Authorization', `Bearer ${test.token}`)
        .send({
          amount: 2000, note: '改', type: '销售开单', unit: '全公司', date: '2026-08-02',
          customer_id: test.data.customerIds[1],
          product_id: test.data.productIds[1],
          contract_id: test.data.contractIds[1],
        });
      expect(res.status).toBe(200);

      // 重新查询确认编辑内容（含关联外键）已持久化，而不是仅返回成功
      const list = await test.request.get('/api/transactions')
        .set('Authorization', `Bearer ${test.token}`);
      const t = list.body.find((x: any) => x.id === r.body.id);
      expect(t.amount).toBe(2000);
      expect(t.note).toBe('改');
      expect(t.date).toBe('2026-08-02');
      expect(t.customer_id).toBe(test.data.customerIds[1]);
      expect(t.product_id).toBe(test.data.productIds[1]);
      expect(t.contract_id).toBe(test.data.contractIds[1]);
    });

    it('PUT /:id 传 null 可清空客户/商品/合同关联（编辑弹窗取消关联）', async () => {
      const r = await test.request.post('/api/transactions')
        .set('Authorization', `Bearer ${test.token}`)
        .send({
          amount: 1, type: '销售开单', date: '2026-08-01',
          customer_id: test.data.customerIds[0],
          product_id: test.data.productIds[0],
          contract_id: test.data.contractIds[0],
        });
      const res = await test.request.put(`/api/transactions/${r.body.id}`)
        .set('Authorization', `Bearer ${test.token}`)
        .send({ customer_id: null, product_id: null, contract_id: null });
      expect(res.status).toBe(200);
      const list = await test.request.get('/api/transactions')
        .set('Authorization', `Bearer ${test.token}`);
      const t = list.body.find((x: any) => x.id === r.body.id);
      expect(t.customer_id).toBeNull();
      expect(t.product_id).toBeNull();
      expect(t.contract_id).toBeNull();
    });

    it('PUT /:id 不存在返回 404', async () => {
      const res = await test.request.put('/api/transactions/9999999')
        .set('Authorization', `Bearer ${test.token}`)
        .send({ amount: 1 });
      expect(res.status).toBe(404);
    });

    it('DELETE /:id 删除', async () => {
      const r = await test.request.post('/api/transactions')
        .set('Authorization', `Bearer ${test.token}`)
        .send({ amount: 1, type: '销售开单', date: '2026-08-01' });
      const res = await test.request.delete(`/api/transactions/${r.body.id}`)
        .set('Authorization', `Bearer ${test.token}`);
      expect(res.status).toBe(200);
    });
  });

  describe('历史类型名写入归一化（旧客户端/直连 API/AI 兼容）', () => {
    it('POST 旧名「销售收入」自动落库为「销售开单」，且收入构成与每日趋势可统计', async () => {
      const created = await test.request.post('/api/transactions')
        .set('Authorization', `Bearer ${test.token}`)
        .send({ amount: 4321, type: '销售收入', date: '2026-09-10', note: '旧类型名归一' });
      expect(created.status).toBe(200);

      // 落库类型必须是迁移后的新标准名
      const list = await test.request.get('/api/transactions')
        .set('Authorization', `Bearer ${test.token}`);
      const row = list.body.find((x: any) => x.id === created.body.id);
      expect(row.type).toBe('销售开单');

      // 统计侧（白名单按新名精确匹配）必须能看到这笔收入，不能成为孤儿流水
      const trendRes = await test.request.get('/api/analysis/daily-trend?startDate=2026-09-10&endDate=2026-09-10')
        .set('Authorization', `Bearer ${test.token}`);
      expect(trendRes.status).toBe(200);
      const composeItem = (trendRes.body.incomeCompose as { name: string; amount: number }[])
        .find((c) => c.name === '销售开单');
      expect(composeItem).toBeDefined();
      expect(Number(composeItem!.amount)).toBeGreaterThanOrEqual(4321);
      const day = (trendRes.body.trend as { date: string; income: number }[])
        .find((d) => d.date === '2026-09-10');
      expect(day).toBeDefined();
      expect(Number(day!.income)).toBeGreaterThanOrEqual(4321);
    });

    it('POST 旧税金名「缴纳税金」自动落库为「税金」', async () => {
      const created = await test.request.post('/api/transactions')
        .set('Authorization', `Bearer ${test.token}`)
        .send({ amount: -123, type: '缴纳税金', date: '2026-09-11', note: '旧税金名归一' });
      expect(created.status).toBe(200);

      const list = await test.request.get('/api/transactions')
        .set('Authorization', `Bearer ${test.token}`);
      const row = list.body.find((x: any) => x.id === created.body.id);
      expect(row.type).toBe('税金');
    });

    it('PUT 提交旧类型名同样归一化为新标准名', async () => {
      const created = await test.request.post('/api/transactions')
        .set('Authorization', `Bearer ${test.token}`)
        .send({ amount: -1, type: '杂费支出', date: '2026-09-12' });
      const updated = await test.request.put(`/api/transactions/${created.body.id}`)
        .set('Authorization', `Bearer ${test.token}`)
        .send({ type: '销售收入' });
      expect(updated.status).toBe(200);

      const list = await test.request.get('/api/transactions')
        .set('Authorization', `Bearer ${test.token}`);
      const row = list.body.find((x: any) => x.id === created.body.id);
      expect(row.type).toBe('销售开单');
    });
  });

  describe('expense-items', () => {
    it('GET / 返回全部', async () => {
      const res = await test.request.get('/api/expense-items')
        .set('Authorization', `Bearer ${test.token}`);
      expect(res.status).toBe(200);
      expect(res.body.length).toBe(14);
    });

    it('POST / 创建', async () => {
      const res = await test.request.post('/api/expense-items')
        .set('Authorization', `Bearer ${test.token}`)
        .send({ kind: 'misc', name: '新支出项' });
      expect(res.status).toBe(200);
    });

    it('POST / 重复返回 400', async () => {
      const res = await test.request.post('/api/expense-items')
        .set('Authorization', `Bearer ${test.token}`)
        .send({ kind: 'misc', name: '培训费' });
      expect(res.status).toBe(400);
    });

    it('PUT /:id 修改', async () => {
      const r = await test.request.post('/api/expense-items')
        .set('Authorization', `Bearer ${test.token}`)
        .send({ kind: 'misc', name: '改名项' });
      const res = await test.request.put(`/api/expense-items/${r.body.id}`)
        .set('Authorization', `Bearer ${test.token}`)
        .send({ name: '改后名' });
      expect(res.status).toBe(200);
    });

    it('DELETE /:id 删除', async () => {
      const r = await test.request.post('/api/expense-items')
        .set('Authorization', `Bearer ${test.token}`)
        .send({ kind: 'misc', name: '待删' });
      const res = await test.request.delete(`/api/expense-items/${r.body.id}`)
        .set('Authorization', `Bearer ${test.token}`);
      expect(res.status).toBe(200);
    });
  });

  describe('expense-types', () => {
    it('GET / 返回全部', async () => {
      const res = await test.request.get('/api/expense-types')
        .set('Authorization', `Bearer ${test.token}`);
      expect(res.status).toBe(200);
      expect(res.body.length).toBe(8);
    });

    it('GET / 按 direction 过滤', async () => {
      const res = await test.request.get('/api/expense-types?direction=income')
        .set('Authorization', `Bearer ${test.token}`);
      res.body.forEach((t: any) => expect(t.direction).toBe('income'));
    });

    it('POST / 创建', async () => {
      const res = await test.request.post('/api/expense-types')
        .set('Authorization', `Bearer ${test.token}`)
        .send({ name: '新类型', direction: 'expense' });
      expect(res.status).toBe(200);
    });

    it('POST / 非法 direction 返回 400', async () => {
      const res = await test.request.post('/api/expense-types')
        .set('Authorization', `Bearer ${test.token}`)
        .send({ name: 'x', direction: 'invalid' });
      expect(res.status).toBe(400);
    });

    it('PUT /:id 修改', async () => {
      const r = await test.request.post('/api/expense-types')
        .set('Authorization', `Bearer ${test.token}`)
        .send({ name: 'put-type', direction: 'expense' });
      const res = await test.request.put(`/api/expense-types/${r.body.id}`)
        .set('Authorization', `Bearer ${test.token}`)
        .send({ name: 'modified', direction: 'expense', enabled: false });
      expect(res.status).toBe(200);
    });
  });

  describe('跨用户隔离', () => {
    it('otherUid 看不到主用户的流水（空列表）', async () => {
      const res = await test.request.get('/api/transactions')
        .set('Authorization', `Bearer ${test.otherToken}`);
      expect(res.status).toBe(200);
      expect(res.body.length).toBe(0);
    });

    it('otherUid 无法修改主用户的流水（404）', async () => {
      const created = await test.request.post('/api/transactions')
        .set('Authorization', `Bearer ${test.token}`)
        .send({ amount: 100, type: '销售开单', date: '2026-08-01' });
      const res = await test.request.put(`/api/transactions/${created.body.id}`)
        .set('Authorization', `Bearer ${test.otherToken}`)
        .send({ amount: 9999 });
      expect(res.status).toBe(404);
    });

    it('otherUid 看不到主用户的支出项（空列表）', async () => {
      const res = await test.request.get('/api/expense-items')
        .set('Authorization', `Bearer ${test.otherToken}`);
      expect(res.status).toBe(200);
      expect(res.body.length).toBe(0);
    });

    it('otherUid 看不到主用户的支出类型（空列表）', async () => {
      const res = await test.request.get('/api/expense-types')
        .set('Authorization', `Bearer ${test.otherToken}`);
      expect(res.status).toBe(200);
      expect(res.body.length).toBe(0);
    });
  });
});