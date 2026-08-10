/**
 * test/setup.ts — 测试文件共享初始化辅助
 *
 * 使用方式：
 * ```ts
 * import { setupTestApp, teardownTestApp, seedTestData, type TestAppContext, type TestDataContext } from '../setup';
 *
 * let ctx: TestAppContext;
 * let data: TestDataContext;
 * beforeAll(async () => {
 *   ctx = await setupTestApp();
 *   data = await seedTestData(getDb());
 * });
 * afterAll(async () => {
 *   await teardownTestApp(ctx);
 * });
 * ```
 */
export { setupTestApp, teardownTestApp } from './helpers/app';
export type { TestAppContext } from './helpers/app';
export { createTestUser, generateTestToken, findUser } from './helpers/auth';
export type { TestUser } from './helpers/auth';
export { seedTestData } from './fixtures/test-data';
export type { TestDataContext } from './fixtures/test-data';
import { getDb } from '../src/drizzle/db';
export { getDb };