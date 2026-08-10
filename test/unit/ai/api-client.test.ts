/**
 * test/unit/ai/api-client.test.ts — 内部 API 客户端单元测试
 *
 * 使用最小 Express app（不依赖数据库），验证：
 * - 未注入 app 时报错
 * - GET 查询参数序列化 / 认证头注入
 * - POST 响应解析（json / send / 404 兜底）
 */
import { describe, it, expect, beforeEach } from 'vitest';
import express, { Express, Request, Response } from 'express';
import { setApp, get, post, put, patch, del } from '../../../src/ai/api-client';

let app: Express;

beforeEach(() => {
  app = express();
  app.use(express.json());
});

describe('api-client', () => {
  it('未注入 app 时 request 报错', async () => {
    // setApp 未调用 → 内部 _app 为 null（每个测试文件独立模块实例）
    await expect(get('/api/x')).rejects.toThrow('未注入');
  });

  it('GET 携带查询参数和认证头', async () => {
    app.get('/api/echo', (req: Request, res: Response) => {
      res.json({ q: req.query, auth: req.headers.authorization });
    });
    setApp(app);
    const r = await get('/api/echo', { a: 1, b: 'x', empty: '', nil: null }, 'tok123');
    expect(r.status).toBe(200);
    const d = r.data as Record<string, unknown>;
    expect((d.q as Record<string, unknown>).a).toBe('1');
    expect((d.q as Record<string, unknown>).b).toBe('x');
    expect((d.q as Record<string, unknown>).empty).toBeUndefined();
    expect(d.auth).toBe('Bearer tok123');
  });

  it('POST/PUT/PATCH/DELETE 方法正确转发', async () => {
    app.post('/api/p', (req: Request, res: Response) => res.json({ m: 'POST', b: req.body }));
    app.put('/api/p', (req: Request, res: Response) => res.json({ m: 'PUT', b: req.body }));
    app.patch('/api/p', (req: Request, res: Response) => res.json({ m: 'PATCH', b: req.body }));
    app.delete('/api/p', (_req: Request, res: Response) => res.json({ m: 'DELETE' }));
    setApp(app);

    const p = await post('/api/p', { amount: 1 }, 't');
    expect((p.data as Record<string, unknown>).m).toBe('POST');

    const pu = await put('/api/p', { amount: 2 }, 't');
    expect((pu.data as Record<string, unknown>).m).toBe('PUT');

    const pa = await patch('/api/p', { status: 'left' }, 't');
    expect((pa.data as Record<string, unknown>).m).toBe('PATCH');

    const d = await del('/api/p', 't');
    expect((d.data as Record<string, unknown>).m).toBe('DELETE');
  });

  it('路由不存在时返回 404 兜底', async () => {
    setApp(app);
    const r = await get('/api/not-exist', {}, 't');
    expect(r.status).toBe(404);
  });

  it('send 解析 JSON 字符串 / 原始文本', async () => {
    app.get('/api/str-json', (_req, res: Response) => res.send('{"ok":true}'));
    app.get('/api/str-raw', (_req, res: Response) => res.send('plain text'));
    setApp(app);
    const j = await get('/api/str-json');
    expect((j.data as Record<string, unknown>).ok).toBe(true);
    const raw = await get('/api/str-raw');
    expect((raw.data as Record<string, unknown>).raw).toBe('plain text');
  });
});
