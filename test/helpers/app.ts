/**
 * test/helpers/app.ts — 测试 Express app 工厂
 *
 * 提供：
 * - setupTestApp()：初始化 PGlite + 建表 + 创建 Express app + 注入 Drizzle 实例
 * - teardownTestApp()：清理 PGlite 连接
 *
 * 使用场景：
 *   beforeAll(async () => { ctx = await setupTestApp(); })
 *   afterAll(async () => { await teardownTestApp(); })
 *   const request = supertest(ctx.app)
 */
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { fileURLToPath } from 'node:url';
import type { Express } from 'express';
import { setTestDb, closeDb } from '../../src/drizzle/db';
import * as schema from '../../src/drizzle/schema';
import { createApp } from '../../src/server';

export interface TestAppContext {
  app: Express;
  pg: PGlite;
}

/**
 * 初始化测试 app：建 PGlite → 跑与生产同一份迁移 SQL 建表 → 创建 Drizzle → 注入 → 创建 Express app。
 * 返回的 app 可用于 supertest 请求。
 */
export async function setupTestApp(): Promise<TestAppContext> {
  const pg = new PGlite();
  const db = drizzle(pg, { schema });
  // 与生产共用同一份 drizzle-kit 生成的迁移 SQL，保证测试环境 schema 与生产一致。
  // 迁移目录按本文件位置解析，不依赖运行时 cwd（与生产侧 __dirname 的确定性对齐）。
  const migrationsFolder = fileURLToPath(new URL('../../src/drizzle/migrations', import.meta.url));
  await migrate(db, { migrationsFolder });
  setTestDb(db);

  const app: Express = createApp({ staticDir: process.cwd() });
  return { app, pg };
}

/**
 * 清理测试 app：关闭 PGlite 连接，解除 Drizzle 实例注入。
 */
export async function teardownTestApp(ctx: TestAppContext): Promise<void> {
  try {
    await ctx.pg.close();
  } catch {
    /* ignore close errors */
  }
  await closeDb();
}