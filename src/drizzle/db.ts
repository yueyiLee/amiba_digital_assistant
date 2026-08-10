/**
 * drizzle/db.ts — Drizzle ORM 数据库实例
 *
 * 基于现有 pg.Pool 创建 Drizzle 实例，复用连接池配置。
 * 对外导出 getDb() 供查询层使用，导出 initDrizzleDb() 供 drizzle/bootstrap.ts 初始化时调用。
 *
 * 支持测试环境注入 PGlite 实例：通过 setTestDb() 覆盖生产数据库实例。
 *
 * SQL 日志通过 DB_LOG_SQL 环境变量控制：
 *   - 未设置或 "0"/"false"：关闭
 *   - "1" 或 "true"：使用默认 console.log
 *   - "pino"：通过 pino logger 输出（与项目日志统一）
 */
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import type { Pool } from 'pg';
import type { Logger } from 'drizzle-orm';
import * as schema from './schema';
import { rootLogger } from '../logger';

/**
 * 数据库实例类型。PGlite 与 node-postgres 的 Drizzle 实例在查询 API 上兼容，
 * 此处统一为生产类型，通过 setTestDb() 在运行时注入 PGlite 实例（内部已强制类型转换）。
 */
export type DrizzleDb = NodePgDatabase<typeof schema>;

let _db: DrizzleDb | null = null;

/**
 * 创建 Drizzle 兼容的 Logger。
 * 当 DB_LOG_SQL=pino 时使用项目统一的 pino logger，
 * 否则回退到 console.log 输出。
 */
function createDrizzleLogger(): Logger | true | undefined {
  const flag = (process.env.DB_LOG_SQL || '').trim().toLowerCase();
  if (!flag || flag === '0' || flag === 'false') return undefined;

  if (flag === 'pino') {
    return {
      logQuery(query: string, params: unknown[]) {
        rootLogger.info({ sql: query, params }, 'drizzle query');
      },
    };
  }

  // 默认：console.log
  return true;
}

/**
 * 获取 Drizzle 数据库实例（懒初始化）
 */
export function getDb(): DrizzleDb {
  if (!_db) {
    throw new Error('Drizzle 数据库未初始化，请先调用 initDrizzleDb(pool) 或 setTestDb(db)');
  }
  return _db;
}

/**
 * 用现有 pg.Pool 初始化 Drizzle 实例（生产环境）
 */
export function initDrizzleDb(pool: Pool): DrizzleDb {
  _db = drizzle(pool, { schema, logger: createDrizzleLogger() });
  return _db;
}

/**
 * 注入测试数据库实例（仅测试环境调用）。
 * 接受任意兼容 DrizzleDb 形状的实例（PGlite / Mock），内部强制转换。
 * 恢复未初始化状态请调用 closeDb()。
 */
export function setTestDb(db: unknown): void {
  // PgliteDatabase 继承自 PgDatabase，与 NodePgDatabase API 兼容；此处按形状注入
  _db = db as DrizzleDb;
}

/**
 * 关闭底层连接（用于测试清理）。如果注入实例有 close 方法则调用。
 */
export async function closeDb(): Promise<void> {
  if (_db && 'close' in _db && typeof (_db as unknown as { close?: () => unknown }).close === 'function') {
    try {
      await (_db as unknown as { close: () => Promise<void> }).close();
    } catch (e) {
      rootLogger.warn({ err: e }, 'closeDb failed');
    }
  }
  _db = null;
}