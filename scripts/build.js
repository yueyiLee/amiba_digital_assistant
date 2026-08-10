/**
 * scripts/build.js — 构建辅助脚本
 *
 * 在 `tsc` 编译完成后执行（由 package.json 的 build 脚本调用）：
 * 1. 复制 public/ 静态资源到 dist/public/（首次构建时执行）
 * 2. 复制 drizzle/migrations/ 下的 .sql 迁移文件到 dist/drizzle/migrations/
 *    （生产运行时 drizzle/migrate.ts 通过 __dirname 定位迁移文件，必须随编译产物一同存在）
 */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');

// 1. 复制 public → dist/public（仅当目标不存在时，避免覆盖已存在产物）
const srcPublic = path.join(root, 'public');
const dstPublic = path.join(root, 'dist', 'public');
if (!fs.existsSync(dstPublic)) {
  fs.cpSync(srcPublic, dstPublic, { recursive: true });
}

// 2. 复制迁移 SQL → dist/drizzle/migrations（迁移源已随源码移入 src/）
const srcMigrations = path.join(root, 'src', 'drizzle', 'migrations');
const dstMigrations = path.join(root, 'dist', 'drizzle', 'migrations');
if (fs.existsSync(srcMigrations)) {
  fs.mkdirSync(dstMigrations, { recursive: true });
  fs.readdirSync(srcMigrations)
    .filter((f) => f.endsWith('.sql'))
    .forEach((f) => fs.copyFileSync(path.join(srcMigrations, f), path.join(dstMigrations, f)));
}
