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
const { execSync } = require('child_process');

const root = path.join(__dirname, '..');
const useNpm = fs.existsSync(path.join(root, 'package-lock.json'));

function run(cmd, cwd) {
  console.log(`[build] ${cmd}${cwd ? ' (in ' + cwd + ')' : ''}`);
  execSync(cmd, { cwd: cwd || root, stdio: 'inherit' });
}

// 1. 构建前端（web/ 独立 Vite 工程），产物复制到 dist/web-dist
const webDir = path.join(root, 'web');
const dstWeb = path.join(root, 'dist', 'web-dist');
if (fs.existsSync(webDir)) {
  const pm = fs.existsSync(path.join(webDir, 'pnpm-lock.yaml')) ? 'pnpm' : useNpm ? 'npm' : 'npm';
  if (!fs.existsSync(path.join(webDir, 'node_modules'))) {
    run(`${pm} install`, webDir);
  }
  // 清理前端上次构建产物，避免旧文件残留
  const webDist = path.join(webDir, 'dist');
  if (fs.existsSync(webDist)) fs.rmSync(webDist, { recursive: true, force: true });
  run(`${pm} run build`, webDir);
  fs.mkdirSync(dstWeb, { recursive: true });
  fs.cpSync(path.join(webDir, 'dist'), dstWeb, { recursive: true });
} else {
  // 无前端工程时回退复制 public
  if (!fs.existsSync(dstWeb)) {
    fs.cpSync(path.join(root, 'public'), path.join(root, 'dist', 'public'), { recursive: true });
  }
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
