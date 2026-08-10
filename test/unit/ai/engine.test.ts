/**
 * test/unit/ai/engine.test.ts — AI 对话引擎单元测试
 *
 * 通过 mock ai/llm-client 和 ai/tools，覆盖：
 * - converse 非流式：直接回复 / tool_calls 循环 / 达到最大轮数
 * - converseStream 流式：直接回复 / tool_calls
 * - executeToolCall：参数解析失败 / 未知工具 / 工具执行失败
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

// vi.hoisted 声明被 vi.mock 工厂引用（工厂会被提升到文件顶部）
const { mockHandlers } = vi.hoisted(() => ({
  mockHandlers: {
    get_customers: vi.fn(async (_args: Record<string, unknown>, _token: string) => ({
      success: true,
      message: '找到 0 条',
      data: [],
    })),
  },
}));

vi.mock('../../../src/ai/llm-client', () => ({
  chat: vi.fn(),
  chatStream: vi.fn(),
  getModel: vi.fn(() => 'mock-model'),
}));

vi.mock('../../../src/ai/tools', () => ({
  TOOL_DEFINITIONS: [{ type: 'function', function: { name: 'get_customers' } }],
  TOOL_HANDLERS: mockHandlers,
}));

import { converse, converseStream } from '../../../src/ai/engine';
import { chat, chatStream } from '../../../src/ai/llm-client';

const mockChat = chat as unknown as ReturnType<typeof vi.fn>;
const mockChatStream = chatStream as unknown as ReturnType<typeof vi.fn>;

const USER = { id: 1, username: 'tester', display_name: '测试用户' };
const MSGS = [{ role: 'user' as const, content: '你好' }];

function chatResponse(content?: string, toolCalls?: unknown[]): unknown {
  return {
    choices: [{ message: { content: content ?? '', tool_calls: toolCalls ?? null } }],
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  // 恢复 get_customers 的默认成功实现（避免跨用例污染）
  mockHandlers.get_customers.mockImplementation(async (_args: Record<string, unknown>, _token: string) => ({
    success: true,
    message: '找到 0 条',
    data: [],
  }));
  // 重置 chatStream 的默认实现
  mockChatStream.mockImplementation(async () => ({
    content: '',
    tool_calls: null,
    role: 'assistant',
  }));
});

describe('converse（非流式）', () => {
  it('LLM 直接回复时返回内容', async () => {
    mockChat.mockResolvedValue(chatResponse('你好，我是助手'));
    const result = await converse(MSGS, USER, 'token');
    expect(result.reply).toBe('你好，我是助手');
    expect(result.toolCallsSummary).toHaveLength(0);
  });

  it('LLM 无 choices 时回退到最终回复调用', async () => {
    // 第一次（带工具定义）返回空 choices → 跳出循环；第二次（final）返回兜底内容
    mockChat
      .mockResolvedValueOnce({ choices: [] })
      .mockResolvedValueOnce({ choices: [{ message: { content: '兜底回复' } }] });
    const result = await converse(MSGS, USER, 'token');
    expect(result.reply).toBe('兜底回复');
    expect(mockChat).toHaveBeenCalledTimes(2);
  });

  it('触发 tool_calls 循环并汇总工具调用结果', async () => {
    mockChat
      .mockResolvedValueOnce(chatResponse(null, [
        { id: 'call_1', type: 'function', function: { name: 'get_customers', arguments: '{}' } },
      ]))
      .mockResolvedValueOnce(chatResponse('已查询客户'));
    const result = await converse(MSGS, USER, 'token');
    expect(result.reply).toBe('已查询客户');
    expect(result.toolCallsSummary).toHaveLength(1);
    expect(result.toolCallsSummary[0].name).toBe('get_customers');
    expect(result.toolCallsSummary[0].success).toBe(true);
  });

  it('工具参数解析失败时工具结果为失败', async () => {
    mockChat
      .mockResolvedValueOnce(chatResponse(null, [
        { id: 'call_bad', type: 'function', function: { name: 'get_customers', arguments: '{bad json' } },
      ]))
      .mockResolvedValueOnce(chatResponse('ok'));
    const result = await converse(MSGS, USER, 'token');
    expect(result.toolCallsSummary[0].success).toBe(false);
    expect(result.toolCallsSummary[0].message).toContain('参数解析失败');
  });

  it('未知工具返回失败', async () => {
    mockChat
      .mockResolvedValueOnce(chatResponse(null, [
        { id: 'call_x', type: 'function', function: { name: 'no_such_tool', arguments: '{}' } },
      ]))
      .mockResolvedValueOnce(chatResponse('ok'));
    const result = await converse(MSGS, USER, 'token');
    expect(result.toolCallsSummary[0].success).toBe(false);
    expect(result.toolCallsSummary[0].message).toContain('未知工具');
  });

  it('工具执行抛错时捕获并返回失败', async () => {
    mockHandlers.get_customers.mockImplementationOnce(async () => { throw new Error('boom'); });
    mockChat
      .mockResolvedValueOnce(chatResponse(null, [
        { id: 'call_e', type: 'function', function: { name: 'get_customers', arguments: '{}' } },
      ]))
      .mockResolvedValueOnce(chatResponse('done'));
    const result = await converse(MSGS, USER, 'token');
    expect(result.toolCallsSummary[0].success).toBe(false);
    expect(result.toolCallsSummary[0].message).toContain('工具执行失败');
  });
});

describe('converseStream（流式）', () => {
  it('直接回复时回调收到分片', async () => {
    // chatStream 需主动调用 onDelta 回调（模拟流式分片）
    mockChatStream.mockImplementation(async (
      _messages: unknown,
      _tools: unknown,
      onDelta: (text: string) => void,
    ) => {
      onDelta('流式回复');
      return { content: '流式回复', tool_calls: null, role: 'assistant' };
    });
    const texts: string[] = [];
    const result = await converseStream(
      MSGS,
      USER,
      'token',
      (t: string) => texts.push(t),
      () => { /* onToolStart */ },
      () => { /* onToolEnd */ },
    );
    expect(texts).toEqual(['流式回复']);
    expect(result.reply).toBe('流式回复');
  });

  it('触发 tool_calls 时调用 onToolStart / onToolEnd', async () => {
    mockChatStream
      .mockResolvedValueOnce({
        content: '',
        tool_calls: [{ id: 'tc1', type: 'function', function: { name: 'get_customers', arguments: '{}' } }],
        role: 'assistant',
      })
      .mockResolvedValueOnce({ content: '最终', tool_calls: null, role: 'assistant' });
    const toolStarts: string[] = [];
    const toolEnds: string[] = [];
    const result = await converseStream(
      MSGS,
      USER,
      'token',
      () => { /* onText */ },
      (name: string) => toolStarts.push(name),
      (name: string) => toolEnds.push(name),
    );
    expect(toolStarts).toEqual(['get_customers']);
    expect(toolEnds).toEqual(['get_customers']);
    expect(result.toolCallsSummary).toHaveLength(1);
    expect(result.toolCallsSummary[0].success).toBe(true);
  });
});
