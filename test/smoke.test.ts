/**
 * test/smoke.test.ts — 基础设施烟测
 *
 * 验证：
 * 1. PGlite 内存数据库可启动并执行 SQL
 * 2. 迁移 SQL 能成功建表（17 张）
 * 3. seedTestData 能完成全量插入
 * 4. Express app 能创建并响应 /api/health
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { eq, sql } from 'drizzle-orm';
import { setupTestApp, teardownTestApp, seedTestData } from './setup';
import type { TestAppContext } from './setup';
import { getDb } from '../src/drizzle/db';
import { users, customers, products, transactions } from '../src/drizzle/schema';

describe('基础设施烟测', () => {
  let ctx: TestAppContext;

  beforeAll(async () => {
    ctx = await setupTestApp();
  }, 30000);

  afterAll(async () => {
    await teardownTestApp(ctx);
  });

  it('PGlite 实例已创建', () => {
    expect(ctx.pg).toBeDefined();
  });

  it('Drizzle 实例已注入', () => {
    const db = getDb();
    expect(db).toBeDefined();
  });

  it('全部 17 张业务表已创建（精确清单）', async () => {
    const db = getDb();
    const r = await db.execute<{ table_name: string }>(sql`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
    `);
    const tables = (r as any).rows.map((row: { table_name: string }) => row.table_name).sort();
    // 与 src/drizzle/migrations/0000_cynical_longshot.sql 建表清单保持一致。
    // 官方 pglite migrator 的追踪表位于 drizzle schema，不进入 public 计数。
    expect(tables).toEqual([
      'categories', 'contract_items', 'contract_services', 'contracts', 'customers',
      'employee_status_history', 'employees', 'expense_items', 'expense_types', 'inventory',
      'products', 'salaries', 'services', 'settings', 'transactions', 'users', 'work_hours',
    ].sort());
  });

  it('seedTestData 完整执行', async () => {
    const data = await seedTestData(getDb());
    expect(data.uid).toBeGreaterThan(0);
    expect(data.otherUid).toBeGreaterThan(0);
    expect(data.customerIds).toHaveLength(10);
    expect(data.productIds).toHaveLength(20);
    expect(data.serviceIds).toHaveLength(8);
    expect(data.employeeIds).toHaveLength(12);
    expect(data.contractIds).toHaveLength(12);
    expect(data.months).toHaveLength(3);

    const db = getDb();
    const usersCount = await db.select({ c: sql<number>`COUNT(*)` }).from(users);
    expect(Number(usersCount[0].c)).toBe(2);

    const txCount = await db.select({ c: sql<number>`COUNT(*)` }).from(transactions);
    expect(Number(txCount[0].c)).toBe(60);
  });

  it('Express app 创建成功并响应 /api/health', async () => {
    const { default: supertest } = await import('supertest');
    const request = supertest(ctx.app);
    const res = await request.get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.time).toBeDefined();
  });

  it('跨用户隔离：otherUser 的客户不在主用户查询结果中', async () => {
    const data = await seedTestData(getDb());
    const db = getDb();
    // 主用户看不到另一用户的客户
    const mainUserCustomers = await db.select().from(customers).where(eq(customers.ownerId, data.uid));
    expect(mainUserCustomers.every((c) => c.name !== '其他用户的客户')).toBe(true);
  });
});