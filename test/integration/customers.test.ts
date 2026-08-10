/**
 * test/integration/customers.test.ts — 客户 API 集成测试
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import supertest from 'supertest';
import {
  setupTestApp, teardownTestApp, seedTestData, getDb,
  type TestAppContext, type TestDataContext,
} from '../setup';
import { users } from '../../src/drizzle/schema/users';
import { eq } from 'drizzle-orm';

describe('API /api/customers', () => {
  let ctx: TestAppContext;
  let data: TestDataContext;
  let request: ReturnType<typeof supertest>;
  let token: string;

  beforeAll(async () => {
    ctx = await setupTestApp();
    data = await seedTestData(getDb());
    request = supertest(ctx.app);
    // 用 seedTestData 中的主用户登录
    const db = getDb();
    const mainUser = (await db.select().from(users).where(eq(users.companyName, '测试经营有限公司')))[0];
    const login = await request.post('/api/auth/login')
      .send({ username: mainUser.username, password: 'test1234' });
    token = login.body.token;
  }, 30000);

  afterAll(async () => {
    await teardownTestApp(ctx);
  });

  describe('认证', () => {
    it('无 token 返回 401', async () => {
      const res = await request.get('/api/customers');
      expect(res.status).toBe(401);
    });

    it('有效 token 通过', async () => {
      const res = await request.get('/api/customers')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
    });
  });

  describe('GET /api/customers', () => {
    it('返回客户列表', async () => {
      const res = await request.get('/api/customers')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBe(10);
    });

    it('只返回当前用户的客户', async () => {
      const res = await request.get('/api/customers')
        .set('Authorization', `Bearer ${token}`);
      res.body.forEach((c: any) => {
        expect(c.ownerId).toBe(data.uid);
      });
    });
  });

  describe('GET /api/customers/summary', () => {
    it('返回应收汇总', async () => {
      const res = await request.get('/api/customers/summary')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });
  });

  describe('POST /api/customers', () => {
    it('创建客户成功', async () => {
      const res = await request.post('/api/customers')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'API测试客户', type: '公司' });
      expect(res.status).toBe(200);
      expect(res.body.id).toBeGreaterThan(0);
    });

    it('缺少 name 返回 400', async () => {
      const res = await request.post('/api/customers')
        .set('Authorization', `Bearer ${token}`)
        .send({ type: '公司' });
      expect(res.status).toBe(400);
      expect(res.body.error).toContain('名称');
    });

    it('缺少 type 返回 400', async () => {
      const res = await request.post('/api/customers')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'X' });
      expect(res.status).toBe(400);
      expect(res.body.error).toContain('类型');
    });
  });

  describe('PUT /api/customers/:id', () => {
    it('更新客户成功', async () => {
      const res = await request.put(`/api/customers/${data.customerIds[0]}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ notes: 'API 修改后' });
      expect(res.status).toBe(200);
    });

    it('不存在的 ID 返回 404', async () => {
      const res = await request.put('/api/customers/9999999')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'x' });
      expect(res.status).toBe(404);
    });
  });

  describe('DELETE /api/customers/:id', () => {
    it('删除客户成功', async () => {
      const r = await request.post('/api/customers')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: '待删', type: '公司' });
      const res = await request.delete(`/api/customers/${r.body.id}`)
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
    });

    it('不存在的 ID 返回 404', async () => {
      const res = await request.delete('/api/customers/9999999')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(404);
    });
  });

  describe('跨用户隔离', () => {
    it('主用户看不到 otherUid 的客户', async () => {
      const res = await request.get('/api/customers')
        .set('Authorization', `Bearer ${token}`);
      res.body.forEach((c: any) => {
        expect(c.name).not.toBe('其他用户的客户');
      });
    });
  });
});