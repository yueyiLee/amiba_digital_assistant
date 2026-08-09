/**
 * drizzle/bootstrap.ts — 生产数据库引导层
 *
 * 职责：创建 pg 连接池 → 初始化 Drizzle 实例 → 执行迁移 → 种子账号 → 健康状态。
 * 替代原根目录 db.ts 的 init/getStatus/getDiag 职责，业务查询层只依赖 drizzle/db.ts。
 *
 * 原生 pg 仅存在于连接池创建与迁移执行器（drizzle/migrate.ts）这两处底层，
 * schema 唯一事实来源是 drizzle-kit 生成的迁移 SQL（drizzle/migrations/）。
 */
import { Pool } from 'pg';
import { initDrizzleDb } from './db.js';
import { runMigrations } from './migrate.js';
import { seedAccounts } from '../seed.js';
import { rootLogger } from '../logger';

export interface DbStatus {
  ready: boolean;
  error: string | null;
}

export interface DiagResult {
  mode: string;
  hasNativePgConfig: boolean;
  poolConnected: boolean;
}

// ===== 初始化状态（供 /api/health 暴露）=====
let dbReady = false;
let dbError: string | null = null;
let _pool: Pool | null = null;

function setDbStatus(ready: boolean, error?: string): void {
  dbReady = ready;
  dbError = error || null;
}

function createPool(): Pool {
  return process.env.DATABASE_URL
    ? new Pool({
        connectionString: process.env.DATABASE_URL,
        max: 10,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 10000,
      })
    : new Pool({
        user: process.env.PG_USER || process.env.PGUSER || 'amoeba',
        host: process.env.PG_HOST || process.env.PGHOST || 'localhost',
        database: process.env.PG_DATABASE || process.env.PGDATABASE || 'amoeba_app',
        password: process.env.PG_PASSWORD || process.env.PGPASSWORD || 'amoeba123',
        port: parseInt(process.env.PG_PORT || process.env.PGPORT || '5432', 10),
        max: 10,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 10000,
      });
}

export function getStatus(): DbStatus {
  return { ready: dbError ? false : dbReady, error: dbError };
}

// 诊断信息：暴露容器内关键环境变量是否存在（不暴露取值），便于排查连接问题
export function getDiag(): DiagResult {
  return {
    mode: 'drizzle',
    hasNativePgConfig: !!(process.env.DATABASE_URL || process.env.PG_HOST || process.env.PG_DATABASE),
    poolConnected: (_pool?.totalCount ?? 0) > 0,
  };
}

/**
 * 初始化数据库：建池 → Drizzle 实例 → 迁移 → 种子账号。
 * 迁移与种子各自容错，任一失败仅记录并标记 degraded，不阻塞服务启动
 * （health 接口可查询到具体错误）。
 */
export async function initDb(): Promise<void> {
  const errors: string[] = [];
  // 单步容错：任一迁移失败仅记录并继续，避免后续关键步骤（含种子账号）被跳过
  const step = async (name: string, fn: () => Promise<unknown>): Promise<void> => {
    try { await fn(); }
    catch (e: unknown) {
      const m = (e as Error).message;
      errors.push(`${name}: ${m}`);
      rootLogger.warn({ step: name, err: e }, 'DB 初始化步骤跳过');
    }
  };

  try {
    if (!_pool) {
      _pool = createPool();
    }
    const pool = _pool;
    initDrizzleDb(pool);

    await step('runMigrations', () => runMigrations(pool));
    await step('seedAccounts', seedAccounts);

    if (errors.length === 0) {
      setDbStatus(true);
      rootLogger.info('数据库初始化完成');
    } else {
      // 迁移有非致命错误，但核心可用：标记为 degraded 而不是彻底失败，保留可读写状态
      setDbStatus(true, `部分初始化步骤跳过: ${errors.join('; ')}`);
      rootLogger.warn({ errors }, '数据库初始化完成（部分步骤跳过）');
    }
  } catch (e: unknown) {
    rootLogger.error({ err: e }, 'DB init 致命异常');
    setDbStatus(false, (e as Error).message);
  }
}
