/**
 * test/helpers/integration.ts — 集成测试通用辅助
 */
import supertest from 'supertest';
import { eq } from 'drizzle-orm';
import type { Express } from 'express';
import { getDb } from '../../src/drizzle/db';
import { users } from '../../src/drizzle/schema/users';
import { generateTestToken } from './auth';
import { seedTestData, type TestDataContext, setupTestApp, teardownTestApp, type TestAppContext } from '../setup';

export interface TestCtx {
  app: Express;
  request: ReturnType<typeof supertest>;
  token: string;
  /** 另一用户的 token（用于跨用户数据隔离断言） */
  otherToken: string;
  data: TestDataContext;
}

export const TEST_USER_PASSWORD = 'test1234';

/**
 * 一站式初始化：建 PGlite → 建表 → 种子数据 → 登录获取 token → 返回测试上下文
 */
export async function bootstrapIntegrationTest(): Promise<{ ctx: TestAppContext; test: TestCtx }> {
  const ctx: TestAppContext = await setupTestApp();
  const data = await seedTestData(getDb());
  const request = supertest(ctx.app);

  // 用主用户登录（密码是 seedTestData 中的 'test1234'）
  const db = getDb();
  const mainUser = (await db.select().from(users).where(eq(users.companyName, '测试经营有限公司')))[0];
  const login = await request.post('/api/auth/login')
    .send({ username: mainUser.username, password: TEST_USER_PASSWORD });

  // 为另一用户签发 token（数据隔离测试用）。username 由 seedTestData 动态生成，从 DB 查询获取。
  const otherUser = (await db.select().from(users).where(eq(users.id, data.otherUid)))[0];
  const otherToken = generateTestToken({
    id: otherUser.id,
    username: otherUser.username,
    role: otherUser.role,
    displayName: otherUser.displayName,
    companyName: otherUser.companyName,
  });

  const test: TestCtx = {
    app: ctx.app,
    request,
    token: login.body.token,
    otherToken,
    data,
  };
  return { ctx, test };
}