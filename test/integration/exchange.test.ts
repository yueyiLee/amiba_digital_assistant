/**
 * test/integration/exchange.test.ts — 汇率 API 集成测试
 *
 * 通过 mock global.fetch 分别覆盖：
 * - 实时汇率成功路径（Frankfurter API）
 * - 离线降级路径（API 失败时返回内置参考汇率）
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest';
import supertest from 'supertest';
import { bootstrapIntegrationTest, type TestCtx } from '../helpers/integration';
import { teardownTestApp, type TestAppContext } from '../setup';
import exchangeRoutes from '../../src/routes/exchange';

describe('API /api/exchange', () => {
  let ctx: TestAppContext;
  let test: TestCtx;

  beforeAll(async () => {
    ({ ctx, test } = await bootstrapIntegrationTest());
  }, 30000);

  afterAll(async () => {
    await teardownTestApp(ctx);
  });

  beforeEach(() => {
    // 清除模块级缓存，避免跨用例污染
    const withReset = exchangeRoutes as unknown as { resetExchangeCache: () => void };
    withReset.resetExchangeCache();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('未认证请求返回 401', async () => {
    const res = await test.request.get('/api/exchange/rate');
    expect(res.status).toBe(401);
  });

  it('GET /rate 实时汇率成功（mock fetch）', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ base: 'CNY', rates: { USD: 0.1475, EUR: 0.1288, CNY: 1 }, date: '2026-08-01' }),
    }));
    const res = await test.request.get('/api/exchange/rate?base=CNY')
      .set('Authorization', `Bearer ${test.token}`);
    expect(res.status).toBe(200);
    expect(res.body.isRealtime).toBe(true);
    expect(res.body.source).toContain('Frankfurter');
    expect(res.body.rates.USD).toBeGreaterThan(0);
  });

  it('GET /rate API 失败时降级为内置参考汇率', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));
    const res = await test.request.get('/api/exchange/rate?base=CNY')
      .set('Authorization', `Bearer ${test.token}`);
    expect(res.status).toBe(200);
    expect(res.body.isRealtime).toBe(false);
    expect(res.body.error).toBeDefined();
    expect(res.body.rates.USD).toBeGreaterThan(0);
  });

  it('GET /rate 命中缓存时不重复请求', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ base: 'CNY', rates: { USD: 0.11 }, date: '2026-08-01' }),
    });
    vi.stubGlobal('fetch', fetchMock);
    await test.request.get('/api/exchange/rate?base=CNY')
      .set('Authorization', `Bearer ${test.token}`);
    await test.request.get('/api/exchange/rate?base=CNY')
      .set('Authorization', `Bearer ${test.token}`);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
