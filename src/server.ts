/**
 * server.ts — 阿米巴经营数字助手 Express 主服务
 * 技术栈：Node.js + Express + PostgreSQL（pg 连接池）
 * 认证：JWT 身份认证 + 用户管理
 *
 * 结构：
 * - createApp()：构造并配置 Express app，供测试和复用
 * - start()：创建 app、监听端口、后台初始化数据库（生产入口）
 */
import dotenv from 'dotenv';
dotenv.config();

import { ensureJwtSecret } from './middleware/auth.js';
// 启动期校验：JWT_SECRET 缺失则明确拒绝启动（保留 I1 安全语义，且 dotenv 已加载）
ensureJwtSecret();

import express, { Express, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { initDb, getStatus, getDiag } from './drizzle/bootstrap.js';
import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import businessRoutes from './routes/index.js';
import exchangeRoutes from './routes/exchange.js';
import wxRoutes from './routes/wx.js';
import aiRoutes from './routes/ai.js';
import * as apiClient from './ai/api-client.js';
import { rootLogger, requestLogger } from './logger.js';

/**
 * 构造并配置 Express app。
 * 测试代码可调用本函数获得 app 实例后通过 supertest 测试，无需监听端口。
 * 默认静态文件路径基于 __dirname，可通过参数覆盖（生产 vs 测试场景）。
 */
/**
 * 解析前端静态目录。
 * build.js 将前端产物复制到 <root>/dist/web-dist（回退 public/）。
 * server 编译产物位于 <root>/dist/server.js，故 __dirname 通常为 <root>/dist；
 * 但若在 src/ 下直接运行（ts-node/tsx），__dirname 为 <root>/src。
 * 这里从 __dirname 沿目录树向上查找首个含 web-dist（或 public）的目录，
 * 使两种运行方式都能正确定位，避免依赖固定的相对层级。
 */
function resolveStaticDir(): string {
  let dir = __dirname;
  for (let i = 0; i < 6; i++) {
    const webDist = path.join(dir, 'web-dist');
    if (fs.existsSync(webDist)) return webDist;
    const publicDir = path.join(dir, 'public');
    if (fs.existsSync(publicDir)) return publicDir;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  // 兜底：按编译后预期布局（<root>/dist/web-dist）拼接
  return path.join(__dirname, 'web-dist');
}

export function createApp(options?: { staticDir?: string }): Express {
  const app: Express = express();
  // 前端构建产物优先使用 web-dist（由 build.js 从 web/ 复制），否则回退 public/ 旧前端
  const staticDir: string = options?.staticDir || resolveStaticDir();

  // 注入 Express app 到 AI apiClient（工具通过它调用已有 RESTful API）
  apiClient.setApp(app);

  // 中间件
  app.use(requestLogger); // 必须在其他中间件之前，为每个请求生成 requestId
  app.use(cors());
  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true }));

  // 静态文件
  app.use(express.static(staticDir));

  // 健康检查（无需认证，需在业务路由前注册）
  app.get('/api/health', (_req: Request, res: Response) => {
    const s = getStatus();
    res.json({
      status: s.ready ? 'ok' : (s.error ? 'degraded' : 'starting'),
      time: new Date().toISOString(),
      db: s,
      diag: getDiag(),
    });
  });

  // API 路由
  app.use('/api/auth', authRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/exchange', exchangeRoutes);
  // 微信 JS-SDK 签名（公开路由，必须挂在含全局 requireAuth 的业务路由之前）
  app.use('/api/wx', wxRoutes);
  app.use('/api', businessRoutes);

  // AI 对话路由（需在 businessRoutes 之后，避免 /api/ai 被 /api/* 兜底）
  app.use('/api/ai', aiRoutes);

  // SPA 兜底：非 API 请求返回 index.html
  app.get('*', (req: Request, res: Response) => {
    if (req.path.startsWith('/api/')) {
      res.status(404).json({ error: '接口不存在' });
      return;
    }
    res.sendFile(path.join(staticDir, 'index.html'));
  });

  // 全局错误处理
  app.use((err: Error, req: Request, res: Response, _next: NextFunction) => {
    req.log.error({ err }, '未捕获的服务器错误');
    const isProduction: boolean = process.env.NODE_ENV === 'production';
    res.status(500).json({ error: isProduction ? '服务器内部错误' : (err.message || '服务器内部错误') });
  });

  return app;
}

// 全局未捕获异常处理，避免进程因未处理的 Promise rejection 退出
process.on('unhandledRejection', (reason: unknown) => {
  rootLogger.error({ err: reason }, 'unhandledRejection');
});
process.on('uncaughtException', (err: Error) => {
  rootLogger.error({ err }, 'uncaughtException');
  // 严重错误可能需要优雅退出，此处保守地仅记录日志
  process.exitCode = 1;
});

/**
 * 生产入口：创建 app、监听端口、后台初始化数据库。
 * 仅在直接执行本文件（npm start / tsx server.ts）时调用，
 * 测试通过 createApp() 获取实例，不进入 start()。
 */
function start(): void {
  const app = createApp();
  const PORT: number = parseInt(process.env.PORT || '3000', 10);

  // 启动：先监听端口（保证 SCF HTTP 探测不会因 9000 无监听而返回 443），再后台初始化数据库
  app.listen(PORT, '0.0.0.0', () => {
    rootLogger.info({ port: PORT }, '阿米巴经营数字助手 已启动（PostgreSQL）');
  });
  // 后台初始化；失败时仅记录，不退出进程（避免端口 9000 无监听导致 443）
  initDb().catch((e: Error) => rootLogger.error({ err: e }, 'initDb 异常'));
}

// 仅在直接执行本文件时启动服务器
// 通过 require.main === module 兼容 tsx 运行时
if (require.main === module) {
  start();
}