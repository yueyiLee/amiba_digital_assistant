/**
 * test/unit/ai/prompts.test.ts — AI 系统提示词单元测试
 */
import { describe, it, expect } from 'vitest';
import { buildSystemPrompt } from '../../../src/ai/prompts';

describe('buildSystemPrompt', () => {
  it('优先使用 displayName', () => {
    const p = buildSystemPrompt('username', '李老板');
    expect(p).toContain('李老板');
    expect(p).not.toContain('username');
  });

  it('displayName 缺失时回退到 username', () => {
    const p = buildSystemPrompt('zhangsan');
    expect(p).toContain('zhangsan');
  });

  it('均缺失时使用未知用户', () => {
    const p = buildSystemPrompt();
    expect(p).toContain('未知用户');
  });

  it('包含核心业务规则', () => {
    const p = buildSystemPrompt('u');
    expect(p).toContain('阿米巴经营');
    expect(p).toContain('附加价值');
    expect(p).toContain('销售收入');
    expect(p).toContain('人民币');
  });
});
