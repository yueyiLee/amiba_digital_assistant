/**
 * test/integration/settings-categories.test.ts — 设置/分类 API 集成测试
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { bootstrapIntegrationTest, type TestCtx } from '../helpers/integration';
import { teardownTestApp, type TestAppContext } from '../setup';

describe('API /api/settings + /api/categories', () => {
  let ctx: TestAppContext;
  let test: TestCtx;

  beforeAll(async () => {
    ({ ctx, test } = await bootstrapIntegrationTest());
  }, 30000);

  afterAll(async () => {
    await teardownTestApp(ctx);
  });

  describe('settings', () => {
    it('GET / 返回设置对象', async () => {
      const res = await test.request.get('/api/settings')
        .set('Authorization', `Bearer ${test.token}`);
      expect(res.status).toBe(200);
      expect(typeof res.body).toBe('object');
      expect(res.body.currency).toBeDefined();
    });

    it('PUT / 批量更新设置', async () => {
      const res = await test.request.put('/api/settings')
        .set('Authorization', `Bearer ${test.token}`)
        .send({ currency: '$', amoeba_enabled: 'true' });
      expect(res.status).toBe(200);
      const r2 = await test.request.get('/api/settings')
        .set('Authorization', `Bearer ${test.token}`);
      expect(r2.body.currency).toBe('$');
    });
  });

  describe('categories', () => {
    it('GET / 返回分类列表', async () => {
      const res = await test.request.get('/api/categories')
        .set('Authorization', `Bearer ${test.token}`);
      expect(res.status).toBe(200);
      expect(res.body.length).toBe(21);
    });

    it('不返回其他用户的分类', async () => {
      const res = await test.request.get('/api/categories')
        .set('Authorization', `Bearer ${test.token}`);
      res.body.forEach((c: any) => expect(c.ownerId).toBe(test.data.uid));
    });
  });

  describe('跨用户隔离', () => {
    it('otherUid 的设置为空对象（不可见主用户设置）', async () => {
      const res = await test.request.get('/api/settings')
        .set('Authorization', `Bearer ${test.otherToken}`);
      expect(res.status).toBe(200);
      expect(Object.keys(res.body).length).toBe(0);
    });

    it('otherUid 更新设置不影响主用户', async () => {
      // 记录主用户当前值
      const before = await test.request.get('/api/settings')
        .set('Authorization', `Bearer ${test.token}`);
      const beforeCurrency = before.body.currency;
      // otherUid 更新自己的设置
      await test.request.put('/api/settings')
        .set('Authorization', `Bearer ${test.otherToken}`)
        .send({ currency: '€' });
      // 主用户值不受影响
      const after = await test.request.get('/api/settings')
        .set('Authorization', `Bearer ${test.token}`);
      expect(after.body.currency).toBe(beforeCurrency);
      // otherUid 自己的设置为 €
      const other = await test.request.get('/api/settings')
        .set('Authorization', `Bearer ${test.otherToken}`);
      expect(other.body.currency).toBe('€');
    });

    it('otherUid 看不到主用户的分类（空列表）', async () => {
      const res = await test.request.get('/api/categories')
        .set('Authorization', `Bearer ${test.otherToken}`);
      expect(res.status).toBe(200);
      expect(res.body.length).toBe(0);
    });
  });
});