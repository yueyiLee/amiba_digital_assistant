/**
 * test/integration/users.test.ts — 用户管理 API 集成测试
 *
 * /api/users 仅 admin（username='admin'）可访问。
 * 因此需要创建一个 username='admin' 的用户，并使用其 token 测 admin 端点。
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { eq } from 'drizzle-orm';
import supertest from 'supertest';
import { bootstrapIntegrationTest, type TestCtx } from '../helpers/integration';
import { teardownTestApp, type TestAppContext } from '../setup';
import { getDb } from '../../src/drizzle/db';
import { users } from '../../src/drizzle/schema/users';
import bcrypt from 'bcryptjs';

describe('API /api/users (admin-only)', () => {
  let ctx: TestAppContext;
  let test: TestCtx;
  let adminToken: string;

  beforeAll(async () => {
    ({ ctx, test } = await bootstrapIntegrationTest());

    // 创建 username='admin' 的用户（系统管理员）用于访问 /api/users
    const db = getDb();
    const hash = bcrypt.hashSync('admin1234', 4);
    await db.insert(users).values({
      username: 'admin',
      passwordHash: hash,
      displayName: '系统管理员',
      role: 'admin',
      companyName: '系统',
    });
    const login = await test.request.post('/api/auth/login')
      .send({ username: 'admin', password: 'admin1234' });
    adminToken = login.body.token;
  }, 30000);

  afterAll(async () => {
    await teardownTestApp(ctx);
  });

  describe('权限校验', () => {
    it('非 admin 用户返回 403', async () => {
      const res = await test.request.get('/api/users')
        .set('Authorization', `Bearer ${test.token}`);
      expect(res.status).toBe(403);
    });

    it('admin 可访问', async () => {
      const res = await test.request.get('/api/users')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });
  });

  describe('admin 端点 CRUD', () => {
    it('GET / 返回用户列表（不含密码）', async () => {
      const res = await test.request.get('/api/users')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      res.body.forEach((u: any) => {
        expect(u.passwordHash).toBeUndefined();
        expect(u.password_hash).toBeUndefined();
      });
    });

    it('POST / 创建用户（缺少密码返回 400）', async () => {
      const res = await test.request.post('/api/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ username: 'new_u_' + Date.now() });
      expect(res.status).toBe(400);
    });

    it('POST / 密码不足 6 位返回 400', async () => {
      const res = await test.request.post('/api/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ username: 'weak_' + Date.now(), password: 'abc', company_name: 'X' });
      expect(res.status).toBe(400);
    });

    it('POST / 缺少企业名称返回 400', async () => {
      const res = await test.request.post('/api/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ username: 'nocomp_' + Date.now(), password: 'abc1234' });
      expect(res.status).toBe(400);
    });

    it('POST / 用户名重复返回 400', async () => {
      const res = await test.request.post('/api/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ username: 'admin', password: 'abc1234', company_name: 'X' });
      expect(res.status).toBe(400);
    });

    it('PUT /:id 修改用户', async () => {
      const r = await test.request.post('/api/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ username: 'upd_' + Date.now(), password: 'abc1234', company_name: '原' });
      const res = await test.request.put(`/api/users/${r.body.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ company_name: '新公司', display_name: '新' });
      expect(res.status).toBe(200);
    });

    it('PUT /:id 用户不存在返回 404', async () => {
      const res = await test.request.put('/api/users/9999999')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ company_name: 'X' });
      expect(res.status).toBe(404);
    });

    it('PUT /:id/password 重置密码', async () => {
      const r = await test.request.post('/api/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ username: 'rp_' + Date.now(), password: 'old1234', company_name: 'X' });
      const res = await test.request.put(`/api/users/${r.body.id}/password`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ newPassword: 'new1234' });
      expect(res.status).toBe(200);
    });

    it('PUT /:id/password 密码不足 6 位返回 400', async () => {
      const r = await test.request.post('/api/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ username: 'short_' + Date.now(), password: 'old1234', company_name: 'X' });
      const res = await test.request.put(`/api/users/${r.body.id}/password`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ newPassword: 'abc' });
      expect(res.status).toBe(400);
    });

    it('DELETE /:id 删除用户', async () => {
      const r = await test.request.post('/api/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ username: 'del_' + Date.now(), password: 'abc1234', company_name: 'X' });
      const res = await test.request.delete(`/api/users/${r.body.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
    });

    it('DELETE /:id 不能删除自己', async () => {
      const db = getDb();
      const admin = (await db.select().from(users).where(eq(users.username, 'admin')))[0];
      const res = await test.request.delete(`/api/users/${admin.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(400);
    });

    it('DELETE /:id 用户不存在返回 404', async () => {
      const res = await test.request.delete('/api/users/9999999')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(404);
    });
  });
});