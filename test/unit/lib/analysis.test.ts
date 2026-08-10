/**
 * test/unit/lib/analysis.test.ts — 业务分析函数单元测试
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import {
  setupTestApp, teardownTestApp, seedTestData, getDb,
  type TestAppContext, type TestDataContext,
} from '../../setup';
import { productAnalysis } from '../../../src/routes/lib/helpers';

describe('lib/analysis.productAnalysis', () => {
  let ctx: TestAppContext;
  let data: TestDataContext;

  beforeAll(async () => {
    ctx = await setupTestApp();
    data = await seedTestData(getDb());
  }, 30000);

  afterAll(async () => {
    await teardownTestApp(ctx);
  });

  function dateRange() {
    const now = new Date();
    const start = new Date(now.getFullYear() - 1, 0, 1);
    return {
      sd: `${start.getFullYear()}-01-01`,
      ed: `${now.getFullYear()}-12-31`,
    };
  }

  it('销售分析返回 total_sale / total_qty / by_qty / by_amount / price_change', async () => {
    const { sd, ed } = dateRange();
    const r = await productAnalysis(data.uid, 'sale', sd, ed);
    expect(typeof r.total_sale).toBe('number');
    expect(typeof r.total_qty).toBe('number');
    expect(Array.isArray(r.by_qty)).toBe(true);
    expect(Array.isArray(r.by_amount)).toBe(true);
    expect(Array.isArray(r.price_change)).toBe(true);
  });

  it('采购分析返回 total_cost = total_sale（direction=purchase）', async () => {
    const { sd, ed } = dateRange();
    const r = await productAnalysis(data.uid, 'purchase', sd, ed);
    expect(r.total_sale).toBeDefined();
    expect(r.total_cost).toBe(r.total_sale);
    expect(r.avg_gm).toBe(0);
  });

  it('其他用户调用得到空结果', async () => {
    const { sd, ed } = dateRange();
    const r = await productAnalysis(data.otherUid, 'sale', sd, ed);
    expect(r.total_sale).toBe(0);
    expect(r.total_qty).toBe(0);
    expect(r.by_qty).toHaveLength(0);
    expect(r.by_amount).toHaveLength(0);
  });

  it('by_qty 最多 5 个且按数量降序', async () => {
    const { sd, ed } = dateRange();
    const r = await productAnalysis(data.uid, 'sale', sd, ed);
    expect(r.by_qty.length).toBeLessThanOrEqual(5);
    for (let i = 0; i < r.by_qty.length - 1; i++) {
      expect(r.by_qty[i].total_qty).toBeGreaterThanOrEqual(r.by_qty[i + 1].total_qty);
    }
  });

  it('by_amount 最多 5 个', async () => {
    const { sd, ed } = dateRange();
    const r = await productAnalysis(data.uid, 'sale', sd, ed);
    expect(r.by_amount.length).toBeLessThanOrEqual(5);
  });
});