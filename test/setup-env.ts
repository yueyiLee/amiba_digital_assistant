/**
 * test/setup-env.ts — Vitest 环境初始化（每个测试文件运行前执行）
 *
 * 设置必要的环境变量：
 * - JWT_SECRET：测试用固定密钥
 * - NODE_ENV：非 production，避免错误信息脱敏
 * - LOG_LEVEL：silent，禁用 pino 日志干扰
 * - DB_LOG_SQL：false，关闭 SQL 日志
 *
 * 注意：此文件不能包含 PGlite 初始化（每个测试文件独立 PGlite 实例）。
 */
process.env.JWT_SECRET = 'test-jwt-secret-for-vitest';
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'silent';
process.env.DB_LOG_SQL = 'false';
// 确保 dotenv.config() 不会读取真实数据库环境变量
process.env.PGHOST = '';
process.env.PGDATABASE = '';
process.env.PGUSER = '';
process.env.PGPASSWORD = '';