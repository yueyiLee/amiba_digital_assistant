/**
 * test/integration/auth.test.ts — 认证 API 集成测试
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import supertest from 'supertest';
import jwt from 'jsonwebtoken';
import { eq } from 'drizzle-orm';
import {
  setupTestApp, teardownTestApp, seedTestData, createTestUser, getDb,
  type TestAppContext, type TestDataContext,
} from '../setup';
import { users } from '../../src/drizzle/schema/users';

describe('API /api/auth', () => {
  let ctx: TestAppContext;
  let data: TestDataContext;
  let request: ReturnType<typeof supertest>;

  beforeAll(async () => {
    ctx = await setupTestApp();
    data = await seedTestData(getDb());
    request = supertest(ctx.app);
  }, 30000);

  afterAll(async () => {
    await teardownTestApp(ctx);
  });

  describe('POST /login', () => {
    it('成功登录返回 token + user', async () => {
      // 创建测试用户
      const u = await createTestUser(getDb(), { username: 'logintest', password: 'pass1234' });
      const res = await request.post('/api/auth/login')
        .send({ username: u.username, password: u.password });
      expect(res.status).toBe(200);
      expect(typeof res.body.token).toBe('string');
      expect(res.body.user.username).toBe(u.username);
      expect(res.body.user.role).toBe('admin');
    });

    it('用户名为空返回 400', async () => {
      const res = await request.post('/api/auth/login')
        .send({ password: 'pass1234' });
      expect(res.status).toBe(400);
      expect(res.body.error).toContain('用户名');
    });

    it('密码为空返回 400', async () => {
      const res = await request.post('/api/auth/login')
        .send({ username: 'logintest' });
      expect(res.status).toBe(400);
    });

    it('用户不存在返回 401', async () => {
      const res = await request.post('/api/auth/login')
        .send({ username: 'notexist_user', password: 'any' });
      expect(res.status).toBe(401);
      expect(res.body.error).toBe('用户名或密码错误');
    });

    it('密码错误返回 401', async () => {
      const u = await createTestUser(getDb(), { username: 'wrongpwd', password: 'right1234' });
      const res = await request.post('/api/auth/login')
        .send({ username: u.username, password: 'wrong' });
      expect(res.status).toBe(401);
    });

    it('无 body 返回 400', async () => {
      const res = await request.post('/api/auth/login').send({});
      expect(res.status).toBe(400);
    });
  });

  describe('GET /me', () => {
    it('携带有效 token 返回当前用户', async () => {
      const u = await createTestUser(getDb(), { username: 'meuser', password: 'pass1234' });
      const login = await request.post('/api/auth/login').send({ username: u.username, password: u.password });
      const res = await request.get('/api/auth/me')
        .set('Authorization', `Bearer ${login.body.token}`);
      expect(res.status).toBe(200);
      expect(res.body.user.username).toBe(u.username);
    });

    it('无 token 返回 401', async () => {
      const res = await request.get('/api/auth/me');
      expect(res.status).toBe(401);
    });

    it('无效 token 返回 401', async () => {
      const res = await request.get('/api/auth/me')
        .set('Authorization', 'Bearer invalid.token.here');
      expect(res.status).toBe(401);
    });

    it('格式错误的 Authorization 返回 401', async () => {
      const res = await request.get('/api/auth/me')
        .set('Authorization', 'Token abc');
      expect(res.status).toBe(401);
    });
  });

  describe('PUT /password', () => {
    it('成功修改密码', async () => {
      const u = await createTestUser(getDb(), { username: 'pwdchange', password: 'old1234' });
      const login = await request.post('/api/auth/login').send({ username: u.username, password: u.password });
      const res = await request.put('/api/auth/password')
        .set('Authorization', `Bearer ${login.body.token}`)
        .send({ oldPassword: 'old1234', newPassword: 'new1234' });
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      // 新密码可登录
      const reLogin = await request.post('/api/auth/login')
        .send({ username: u.username, password: 'new1234' });
      expect(reLogin.status).toBe(200);
    });

    it('新密码不足 6 位返回 400', async () => {
      const u = await createTestUser(getDb(), { username: 'shortpwd', password: 'old1234' });
      const login = await request.post('/api/auth/login').send({ username: u.username, password: u.password });
      const res = await request.put('/api/auth/password')
        .set('Authorization', `Bearer ${login.body.token}`)
        .send({ oldPassword: 'old1234', newPassword: 'abc' });
      expect(res.status).toBe(400);
      expect(res.body.error).toContain('6');
    });

    it('原密码错误返回 400', async () => {
      const u = await createTestUser(getDb(), { username: 'wrongold', password: 'right1234' });
      const login = await request.post('/api/auth/login').send({ username: u.username, password: u.password });
      const res = await request.put('/api/auth/password')
        .set('Authorization', `Bearer ${login.body.token}`)
        .send({ oldPassword: 'wrong1234', newPassword: 'new1234' });
      expect(res.status).toBe(400);
      expect(res.body.error).toContain('原密码');
    });

    it('无 token 返回 401', async () => {
      const res = await request.put('/api/auth/password')
        .send({ oldPassword: 'a', newPassword: 'b12345' });
      expect(res.status).toBe(401);
    });
  });

  describe('JWT Token 行为', () => {
    it('登录后 token 可用于其他受保护 API', async () => {
      const u = await createTestUser(getDb(), { username: 'tokuser', password: 'pass1234' });
      const login = await request.post('/api/auth/login').send({ username: u.username, password: u.password });
      const res = await request.get('/api/customers')
        .set('Authorization', `Bearer ${login.body.token}`);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    it('过期 token 返回 401（登录已过期）', async () => {
      const u = await createTestUser(getDb(), { username: 'expireduser', password: 'pass1234' });
      const expired = jwt.sign(
        { id: u.id, username: u.username, role: u.role, display_name: u.username, company_name: '测试公司' },
        process.env.JWT_SECRET!,
        { expiresIn: '-1s' } // 立即过期
      );
      const res = await request.get('/api/customers')
        .set('Authorization', `Bearer ${expired}`);
      expect(res.status).toBe(401);
    });

    it('错误签名的 token 返回 401', async () => {
      const u = await createTestUser(getDb(), { username: 'badsign', password: 'pass1234' });
      const forged = jwt.sign(
        { id: u.id, username: u.username, role: u.role, display_name: u.username, company_name: '测试公司' },
        'wrong-secret-key',
        { expiresIn: '1h' }
      );
      const res = await request.get('/api/customers')
        .set('Authorization', `Bearer ${forged}`);
      expect(res.status).toBe(401);
    });

    it('用户被删除后旧 token 的签名仍有效（无状态 JWT 语义）', async () => {
      const u = await createTestUser(getDb(), { username: 'deleteduser', password: 'pass1234' });
      const login = await request.post('/api/auth/login').send({ username: u.username, password: u.password });
      // 删除该用户
      await getDb().delete(users).where(eq(users.id, u.id));
      // /me 仅从 token payload 返回，不查数据库 → 仍返回 200（记录无状态 JWT 的已知语义）
      const me = await request.get('/api/auth/me')
        .set('Authorization', `Bearer ${login.body.token}`);
      expect(me.status).toBe(200);
      expect(me.body.user.id).toBe(u.id);
    });
  });
});