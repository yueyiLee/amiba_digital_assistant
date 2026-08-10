/**
 * test/integration/ai.test.ts — AI 对话路由集成测试
 *
 * 通过 vi.mock 模拟 src/ai/engine.ts（converse / converseStream），
 * 避免真实调用外部 LLM API。覆盖：
 * - 认证边界（401）
 * - 参数校验（缺少 messages → 400）
 * - 非流式对话 chat-sync（200 + reply）
 * - 流式对话 chat（SSE，200 + text/event-stream）
 */
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import supertest from 'supertest';
import { bootstrapIntegrationTest, type TestCtx } from '../helpers/integration';
import { teardownTestApp, type TestAppContext } from '../setup';

// 必须在导入 server/routes 之前 mock（vi.mock 自动提升到文件顶部）
vi.mock('../../src/ai/engine', () => ({
  converse: vi.fn(async () => ({ reply: '模拟回复：你好，我是 AI 助手', toolCallsSummary: [] })),
  converseStream: vi.fn(async (
    _messages: unknown,
    _user: unknown,
    _token: string,
    onText: (text: string) => void,
    _onToolStart: (name: string) => void,
    _onToolEnd: (name: string, result: Record<string, unknown>) => void,
  ) => {
    onText('模拟流式');
    onText('回复');
    return { reply: '模拟流式回复', toolCallsSummary: [] };
  }),
}));

describe('API /api/ai', () => {
  let ctx: TestAppContext;
  let test: TestCtx;

  beforeAll(async () => {
    ({ ctx, test } = await bootstrapIntegrationTest());
  }, 30000);

  afterAll(async () => {
    await teardownTestApp(ctx);
  });

  it('未认证返回 401', async () => {
    const res = await test.request.post('/api/ai/chat-sync').send({ messages: [{ role: 'user', content: 'hi' }] });
    expect(res.status).toBe(401);
  });

  it('缺少 messages 返回 400（chat-sync）', async () => {
    const res = await test.request.post('/api/ai/chat-sync')
      .set('Authorization', `Bearer ${test.token}`)
      .send({});
    expect(res.status).toBe(400);
    expect(res.body.error).toContain('消息');
  });

  it('缺少 messages 返回 400（chat）', async () => {
    const res = await test.request.post('/api/ai/chat')
      .set('Authorization', `Bearer ${test.token}`)
      .send({ messages: [] });
    expect(res.status).toBe(400);
  });

  it('POST /chat-sync 非流式对话成功', async () => {
    const res = await test.request.post('/api/ai/chat-sync')
      .set('Authorization', `Bearer ${test.token}`)
      .send({ messages: [{ role: 'user', content: '本月利润是多少？' }] });
    expect(res.status).toBe(200);
    expect(typeof res.body.reply).toBe('string');
    expect(res.body.reply.length).toBeGreaterThan(0);
  });

  it('POST /chat 流式对话返回 SSE 事件', async () => {
    const res = await test.request.post('/api/ai/chat')
      .set('Authorization', `Bearer ${test.token}`)
      .send({ messages: [{ role: 'user', content: '你好' }] });
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/event-stream');
    // SSE 文本应包含 start / text / done 事件
    expect(res.text).toContain('event: start');
    expect(res.text).toContain('event: text');
    expect(res.text).toContain('event: done');
    // SSE 按 chunk 发送，两个 text 事件分别包含"模拟流式"和"回复"
    expect(res.text).toContain('模拟流式');
    expect(res.text).toContain('"text":"回复"');
  });
});
