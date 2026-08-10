/**
 * vitest.config.ts — Vitest 配置
 *
 * 关键策略：
 * - testDir：test/ 子目录
 * - environment：node（不需要 DOM）
 * - pool：forks（默认 threads，PGlite + Drizzle 在 threads 偶有问题）
 * - include：单元测试和集成测试
 * - setupFiles：在每个测试文件运行前初始化环境（JWT_SECRET 等）
 */
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    exclude: ['node_modules/**', 'dist/**'],
    globals: true,
    environment: 'node',
    pool: 'forks',
    testTimeout: 30000,
    hookTimeout: 30000,
    teardownTimeout: 30000,
    setupFiles: ['./test/setup-env.ts'],
    // 串行运行避免 PGlite 内存压力（20+ 文件同时跑会占用大量内存）
    fileParallelism: false,
    reporters: ['default'],
    // 覆盖率：仅统计业务代码（路由 + 查询层 + AI），排除测试/配置/入口
    // 说明：drizzle/bootstrap.ts 与 drizzle/migrate.ts（生产 DB 引导/迁移）依赖真实 pg Pool，PGlite 无法覆盖，故移出统计范围。
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      reportsDirectory: './coverage',
      // 关闭自动清理：避免在受限环境下删除 coverage 目录触发保护（手工清理即可）
      clean: false,
      cleanOnRerun: false,
      include: ['src/routes/**/*.ts', 'src/drizzle/queries/**/*.ts', 'src/middleware/**/*.ts', 'src/ai/**/*.ts', 'src/server.ts'],
      exclude: [
        '**/*.d.ts',
      ],
      thresholds: {
        lines: 70,
        functions: 60,
        branches: 50,
        statements: 70,
      },
    },
  },
});