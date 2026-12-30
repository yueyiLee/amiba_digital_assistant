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

    it('应付款口径=全量总支出（含现金支出与自定义类型）−现金支出', async () => {
      // 新增一笔硬编码四类之外的自定义支出
      const customType = '自定义支出_cockpit回归';
      const create = await auth(test.request.post('/api/transactions').send({
        amount: -333, type: customType, date: '2026-12-15', note: '总支出全量口径回归',
      }));
      expect(create.status).toBe(200);

      const qs = `startDate=${DATE_RANGE.sd}&endDate=${DATE_RANGE.ed}`;
      const [cockpitRes, trendRes] = await Promise.all([
        auth(test.request.get(`/api/analysis/cockpit?${qs}`)),
        auth(test.request.get(`/api/analysis/daily-trend?${qs}`)),
      ]);
      expect(cockpitRes.status).toBe(200);
      const compose = trendRes.body.expenseCompose as { name: string; amount: number }[];
      // 自定义支出类型必须出现在支出构成中
      expect(compose.some(i => i.name === customType)).toBe(true);
      const totalAll = compose.reduce((s, i) => s + Number(i.amount), 0);
      const cashOut = Number(compose.find(i => i.name === '现金支出')?.amount ?? 0);
      // 看板「应付款」副标题为「总支出−现金支出」，其中总支出须为全量支出口径
      expect(cockpitRes.body.kpi.payable).toBeCloseTo(totalAll - cashOut, 2);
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

    it('kpi.total_expense 包含现金支出与用户自定义支出类型（全量口径）', async () => {
      const customType = '自定义支出_overview回归';
      const create = await auth(test.request.post('/api/transactions').send({
        amount: -444, type: customType, date: '2026-12-17', note: '总览总支出口径回归',
      }));
      expect(create.status).toBe(200);

      const qs = `startDate=${DATE_RANGE.sd}&endDate=${DATE_RANGE.ed}`;
      const [overviewRes, trendRes] = await Promise.all([
        auth(test.request.get(`/api/analysis/overview?${qs}`)),
        auth(test.request.get(`/api/analysis/daily-trend?${qs}`)),
      ]);
      expect(overviewRes.status).toBe(200);
      const compose = trendRes.body.expenseCompose as { name: string; amount: number }[];
      const totalAll = compose.reduce((s, i) => s + Number(i.amount), 0);
      // 总览「本期总支出」须等于支出构成全量合计
      expect(overviewRes.body.kpi.total_expense).toBeCloseTo(totalAll, 2);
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

    it('GET /analysis/expense 总费用为全量支出口径（含现金/自定义），税金取「税金」类型，趋势自洽', async () => {
      // 造数：税金（修正旧常量「缴纳税金」取不到值）+ 现金支出 + 白名单外自定义类型
      const creates = await Promise.all([
        auth(test.request.post('/api/transactions').send({ amount: -111, type: '税金', date: '2026-12-15', note: '费用分析税金回归' })),
        auth(test.request.post('/api/transactions').send({ amount: -222, type: '现金支出', date: '2026-12-15', note: '费用分析现金回归' })),
        auth(test.request.post('/api/transactions').send({ amount: -333, type: '办公费_expense回归', date: '2026-12-16', note: '费用分析自定义回归' })),
      ]);
      creates.forEach(r => expect(r.status).toBe(200));

      const res = await auth(test.request.get('/api/analysis/expense?startDate=2020-01-01&endDate=2030-12-31'));
      expect(res.status).toBe(200);
      const { kpi, trend, compose } = res.body as {
        kpi: Record<string, number>;
        trend: Array<Record<string, number | string>>;
        compose: Array<{ name: string; amount: number }>;
      };

      // 税金必须取实际入库的「税金」类型（旧实现误取「缴纳税金」导致恒为 0）
      expect(kpi.tax).toBeGreaterThanOrEqual(111);
      // 自定义支出类型必须出现在费用构成中
      expect(compose.some(c => c.name === '办公费_expense回归')).toBe(true);

      // KPI 总费用 = 费用构成合计（全量支出口径）
      const composeTotal = compose.reduce((s, c) => s + Number(c.amount), 0);
      expect(kpi.total).toBeCloseTo(composeTotal, 2);
      // 其他支出至少包含现金支出 222 + 自定义 333
      expect(kpi.other).toBeGreaterThanOrEqual(555);
      // 四大成本 + 其他 = 总费用
      expect(kpi.total).toBeCloseTo(kpi.material + kpi.process + kpi.misc + kpi.tax + kpi.other, 2);

      // 月度趋势：每月含 other，且五项之和 = 当月 total；各月合计 = KPI 总费用
      expect(Array.isArray(trend)).toBe(true);
      trend.forEach((row) => {
        expect(row).toHaveProperty('other');
        expect(Number(row.total)).toBeCloseTo(
          Number(row.material) + Number(row.process) + Number(row.misc) + Number(row.tax) + Number(row.other),
          2,
        );
      });
      const trendTotal = trend.reduce((s, row) => s + Number(row.total), 0);
      expect(trendTotal).toBeCloseTo(kpi.total, 2);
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

    it('expenseCompose 包含用户自定义支出类型，且合计等于 trend 支出合计（全量口径）', async () => {
      const customType = '自定义支出_dailyTrend回归';
      const create = await auth(test.request.post('/api/transactions').send({
        amount: -222, type: customType, date: '2026-12-16', note: '支出构成白名单回归',
      }));
      expect(create.status).toBe(200);

      const res = await auth(test.request.get('/api/analysis/daily-trend'));
      expect(res.status).toBe(200);
      const compose = res.body.expenseCompose as { name: string; amount: number }[];
      // 白名单外的自定义类型不得被过滤
      expect(compose.some(i => i.name === customType)).toBe(true);
      // 构成合计（看板「总支出」口径）必须与每日趋势中的支出合计一致
      const composeTotal = compose.reduce((s, i) => s + Number(i.amount), 0);
      const trendExpense = (res.body.trend as { expense: number }[])
        .reduce((s, d) => s + Number(d.expense), 0);
      expect(composeTotal).toBeCloseTo(trendExpense, 2);
    });

    it('incomeTrend 与 incomeCompose 同口径：自定义收入类型不进入趋势，两者合计一致（三类白名单）', async () => {
      // 白名单外的自定义收入（孤立日期，便于精确断言当日趋势）
      const customIncomeType = '自定义收入_dailyTrend回归';
      const create = await auth(test.request.post('/api/transactions').send({
        amount: 7777, type: customIncomeType, date: '2026-09-20', note: '收入口径对齐回归',
      }));
      expect(create.status).toBe(200);

      const res = await auth(test.request.get('/api/analysis/daily-trend'));
      expect(res.status).toBe(200);

      const incomeCompose = res.body.incomeCompose as { name: string; amount: number }[];
      // 收入构成只含三类预设收入，自定义收入不得出现
      expect(incomeCompose.some(i => i.name === customIncomeType)).toBe(false);

      // 趋势当日收入必须与构成同口径（该日仅有一笔白名单外收入，故为 0）
      const day = (res.body.trend as { date: string; income: number }[])
        .find(d => d.date === '2026-09-20');
      expect(day).toBeDefined();
      expect(Number(day!.income)).toBe(0);

      // 同一响应内：收入趋势合计 = 收入构成合计（含退货冲红正负相抵）
      const composeIncomeTotal = incomeCompose.reduce((s, i) => s + Number(i.amount), 0);
      const trendIncomeTotal = (res.body.trend as { income: number }[])
        .reduce((s, d) => s + Number(d.income), 0);
      expect(trendIncomeTotal).toBeCloseTo(composeIncomeTotal, 2);
    });
  });
});