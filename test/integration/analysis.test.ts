/**
 * test/integration/analysis.test.ts — 分析 API 集成测试
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import supertest from 'supertest';
import { bootstrapIntegrationTest, type TestCtx } from '../helpers/integration';
import { teardownTestApp, type TestAppContext } from '../setup';

const DATE_RANGE = {
  sd: '2020-01-01',
  ed: '2099-12-31',
};

describe('API /api/analysis/*', () => {
  let ctx: TestAppContext;
  let test: TestCtx;

  beforeAll(async () => {
    ({ ctx, test } = await bootstrapIntegrationTest());
  }, 30000);

  afterAll(async () => {
    await teardownTestApp(ctx);
  });

  const auth = (req: supertest.Request): supertest.Request => req.set('Authorization', `Bearer ${test.token}`);

  describe('cockpit 驾驶舱', () => {
    it('GET /analysis/cockpit 返回 KPI 和 alerts', async () => {
      const res = await auth(test.request.get(`/api/analysis/cockpit?startDate=${DATE_RANGE.sd}&endDate=${DATE_RANGE.ed}`));
      expect(res.status).toBe(200);
      expect(res.body.kpi).toBeDefined();
      expect(res.body.alerts).toBeDefined();
      expect(res.body.tops).toBeDefined();
      expect(typeof res.body.kpi.total_sales).toBe('number');
    });
  });

  describe('overview 总览', () => {
    it('GET /analysis/overview', async () => {
      const res = await auth(test.request.get(`/api/analysis/overview?startDate=${DATE_RANGE.sd}&endDate=${DATE_RANGE.ed}`));
      expect(res.status).toBe(200);
      expect(res.body.kpi).toBeDefined();
      expect(res.body.alerts).toBeDefined();
      expect(res.body.top_customers).toBeDefined();
    });
  });

  describe('商品分析', () => {
    it('GET /analysis/product-sales', async () => {
      const res = await auth(test.request.get('/api/analysis/product-sales'));
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.by_qty)).toBe(true);
    });

    it('GET /analysis/product-purchase', async () => {
      const res = await auth(test.request.get('/api/analysis/product-purchase'));
      expect(res.status).toBe(200);
    });

    it('GET /analysis/product 小程序版（双视角）', async () => {
      const res = await auth(test.request.get('/api/analysis/product'));
      expect(res.status).toBe(200);
      expect(res.body.sales).toBeDefined();
      expect(res.body.purchase).toBeDefined();
      expect(res.body.detail).toBeDefined();
    });
  });

  describe('客户分析', () => {
    it('GET /analysis/customer', async () => {
      const res = await auth(test.request.get('/api/analysis/customer'));
      expect(res.status).toBe(200);
      expect(res.body.kpi).toBeDefined();
      expect(res.body.top5).toBeDefined();
      expect(res.body.aging).toBeDefined();
      expect(res.body.tiers).toBeDefined();
    });
  });

  describe('合同分析', () => {
    it('GET /analysis/contract', async () => {
      const res = await auth(test.request.get('/api/analysis/contract'));
      expect(res.status).toBe(200);
      expect(res.body.kpi).toBeDefined();
      expect(res.body.rows).toBeDefined();
      expect(res.body.rows.length).toBeGreaterThan(0);
    });
  });

  describe('费用/资金分析', () => {
    it('GET /analysis/expense', async () => {
      const res = await auth(test.request.get('/api/analysis/expense'));
      expect(res.status).toBe(200);
      expect(res.body.kpi).toBeDefined();
    });

    it('GET /analysis/cash', async () => {
      const res = await auth(test.request.get('/api/analysis/cash'));
      expect(res.status).toBe(200);
      expect(res.body.kpi).toBeDefined();
    });
  });

  describe('阿米巴', () => {
    it('GET /analysis/amoeba', async () => {
      const res = await auth(test.request.get('/api/analysis/amoeba'));
      expect(res.status).toBe(200);
      expect(res.body.kpi).toBeDefined();
      expect(res.body.hourly_added_value).toBeDefined();
    });
  });

  describe('daily-trend', () => {
    it('GET /analysis/daily-trend', async () => {
      const res = await auth(test.request.get('/api/analysis/daily-trend'));
      expect(res.status).toBe(200);
      expect(res.body.trend).toBeDefined();
      expect(res.body.incomeCompose).toBeDefined();
      expect(res.body.expenseCompose).toBeDefined();
    });
  });
});