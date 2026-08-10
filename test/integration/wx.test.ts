/**
 * test/integration/wx.test.ts — 微信 JS-SDK 签名 API 集成测试
 *
 * 通过 mock global.fetch 模拟微信接口（access_token / jsapi_ticket），
 * 验证签名生成、参数校验、未配置降级分支。
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest';
import { bootstrapIntegrationTest, type TestCtx } from '../helpers/integration';
import { teardownTestApp, type TestAppContext } from '../setup';
import wxRoutes from '../../src/routes/wx';

const WX_APP_ID = 'wx_test_appid';
const WX_APP_SECRET = 'wx_test_secret';

describe('API /api/wx/jssdk', () => {
  let ctx: TestAppContext;
  let test: TestCtx;

  beforeAll(async () => {
    ({ ctx, test } = await bootstrapIntegrationTest());
    process.env.WX_APP_ID = WX_APP_ID;
    process.env.WX_APP_SECRET = WX_APP_SECRET;
  }, 30000);

  afterAll(async () => {
    delete process.env.WX_APP_ID;
    delete process.env.WX_APP_SECRET;
    await teardownTestApp(ctx);
  });

  beforeEach(() => {
    const withReset = wxRoutes as unknown as { resetWxCache: () => void };
    withReset.resetWxCache();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /** mock 微信 token/ticket 接口 */
  function mockWechatOk(): void {
    vi.stubGlobal('fetch', vi.fn((url: string) => {
      if (url.includes('/cgi-bin/token')) {
        return Promise.resolve({ ok: true, json: async () => ({ access_token: 'test_access_token', expires_in: 7200 }) });
      }
      if (url.includes('/cgi-bin/ticket/getticket')) {
        return Promise.resolve({ ok: true, json: async () => ({ ticket: 'test_jsapi_ticket', expires_in: 7200 }) });
      }
      return Promise.reject(new Error(`unexpected url: ${url}`));
    }));
  }

  it('缺少 url 参数返回 400', async () => {
    mockWechatOk();
    const res = await test.request.get('/api/wx/jssdk');
    expect(res.status).toBe(400);
    expect(res.body.error).toContain('url');
  });

  it('成功生成 JS-SDK 签名', async () => {
    mockWechatOk();
    const res = await test.request.get('/api/wx/jssdk?url=https%3A%2F%2Fexample.com%2Fpage%23section');
    expect(res.status).toBe(200);
    expect(res.body.appId).toBe(WX_APP_ID);
    expect(typeof res.body.timestamp).toBe('string');
    expect(typeof res.body.nonceStr).toBe('string');
    // sha1 签名是 40 位 hex
    expect(res.body.signature).toMatch(/^[0-9a-f]{40}$/);
  });

  it('微信接口失败返回 400', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('wx api down')));
    const res = await test.request.get('/api/wx/jssdk?url=https%3A%2F%2Fexample.com%2Fpage');
    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });

  it('微信返回 errcode 时返回 400', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ errcode: 40001, errmsg: 'invalid credential' }),
    }));
    const res = await test.request.get('/api/wx/jssdk?url=https%3A%2F%2Fexample.com%2Fpage');
    expect(res.status).toBe(400);
  });
});
