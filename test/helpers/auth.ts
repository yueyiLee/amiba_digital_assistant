/**
 * test/helpers/auth.ts — 测试 JWT 签发辅助
 *
 * 提供：
 * - generateTestToken(userId, role)：签发 JWT token
 * - createTestUser(db, role?)：创建测试用户并返回 { userId, token }
 */
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { eq } from 'drizzle-orm';
import { users } from '../../src/drizzle/schema/users';
import type { DrizzleDb } from '../../src/drizzle/db';

const TEST_JWT_SECRET = 'test-jwt-secret-for-vitest';

export interface TestUser {
  id: number;
  username: string;
  password: string;
  role: string;
  token: string;
}

/**
 * 生成测试 JWT token。
 * 包含路由层 requireAuth 中间件依赖的全部字段。
 */
export function generateTestToken(
  user: { id: number; username: string; role: string; displayName?: string; companyName?: string }
): string {
  return jwt.sign(
    {
      id: user.id,
      username: user.username,
      role: user.role || 'admin',
      display_name: user.displayName || user.username,
      company_name: user.companyName || '',
    },
    TEST_JWT_SECRET,
    { expiresIn: '7d' }
  );
}

/**
 * 创建测试用户（密码 hash 用 4 rounds 加速测试）。
 * 返回结构包含 id / username / 原始密码 / token，方便调用方直接登录或传 header。
 */
export async function createTestUser(
  db: DrizzleDb,
  options?: { username?: string; password?: string; role?: string; displayName?: string; companyName?: string }
): Promise<TestUser> {
  const username = options?.username || `tester_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  const password = options?.password || 'test1234';
  const role = options?.role || 'admin';
  const displayName = options?.displayName || username;
  const companyName = options?.companyName || '测试公司';

  const hash = bcrypt.hashSync(password, 4);
  const r = await db.insert(users).values({
    username,
    passwordHash: hash,
    displayName,
    role,
    companyName,
  }).returning({ id: users.id });

  const userId = r[0].id;
  return {
    id: userId,
    username,
    password,
    role,
    token: generateTestToken({ id: userId, username, role, displayName, companyName }),
  };
}

/**
 * 通过用户名查找用户。
 */
export async function findUser(db: DrizzleDb, username: string) {
  const rows = await db.select().from(users).where(eq(users.username, username)).limit(1);
  return rows[0] || null;
}