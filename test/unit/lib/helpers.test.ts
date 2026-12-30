/**
 * test/unit/lib/helpers.test.ts — 工具函数单元测试
 */
import { describe, it, expect } from 'vitest';
import { Response, Request } from 'express';
import { ok, fail400, fail404, failErr, numOf, daysSince, buildTxFilter, fmtCny, normalizeTransactionType } from '../../../src/routes/lib/helpers';

describe('lib/helpers', () => {
  function mockRes(): Response {
    const res: any = {
      statusCode: 200,
      body: undefined,
      headersSent: false,
      status(c: number) { this.statusCode = c; return this; },
      json(d: unknown) { this.body = d; return this; },
    };
    return res as Response;
  }

  describe('ok / fail400 / fail404', () => {
    it('ok 设置 200 + JSON 响应体', () => {
      const res = mockRes();
      ok(res, { x: 1 });
      expect(res.statusCode).toBe(200);
      expect((res as any).body).toEqual({ x: 1 });
    });

    it('fail400 设置 400 + error 字段', () => {
      const res = mockRes();
      fail400(res, '参数错误');
      expect(res.statusCode).toBe(400);
      expect((res as any).body).toEqual({ error: '参数错误' });
    });

    it('fail404 设置 404 + error 字段', () => {
      const res = mockRes();
      fail404(res, '资源不存在');
      expect(res.statusCode).toBe(404);
      expect((res as any).body).toEqual({ error: '资源不存在' });
    });

    it('failErr 设置 400 + 通用错误消息（不暴露堆栈）', () => {
      const res = mockRes();
      failErr(res, new Error('数据库密码错'));
      expect(res.statusCode).toBe(400);
      const body = (res as any).body as { error: string };
      expect(body.error).toBe('操作失败，请稍后重试');
      expect(body.error).not.toContain('数据库密码');
    });

    it('failErr 接受非 Error 对象（字符串）', () => {
      const res = mockRes();
      failErr(res, 'string error');
      expect(res.statusCode).toBe(400);
    });

    it('failErr 无 req.log 时回退 console', () => {
      const res = mockRes();
      // 不注入 req，应走 console.error 分支
      const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
      failErr(res, new Error('boom'));
      expect(spy).toHaveBeenCalled();
      spy.mockRestore();
    });

    it('failErr 注入 req.log 时使用 pino 风格 logger', () => {
      const res = mockRes();
      const logFn = vi.fn();
      (res as any).req = { log: { error: logFn } };
      failErr(res, new Error('boom'));
      expect(logFn).toHaveBeenCalled();
    });
  });

  describe('numOf', () => {
    it('null/undefined 返回 0', () => {
      expect(numOf(null)).toBe(0);
      expect(numOf(undefined)).toBe(0);
    });

    it('合法数字返回原值', () => {
      expect(numOf(42)).toBe(42);
      expect(numOf(0)).toBe(0);
      expect(numOf(-3.5)).toBe(-3.5);
    });

    it('字符串数字转换', () => {
      expect(numOf('123.4')).toBe(123.4);
    });

    it('非数字返回 0', () => {
      expect(numOf('abc')).toBe(0);
      expect(numOf(NaN)).toBe(0);
      expect(numOf({})).toBe(0);
    });
  });

  describe('daysSince', () => {
    it('空字符串返回 0', () => {
      expect(daysSince('')).toBe(0);
    });

    it('非法日期返回 0', () => {
      expect(daysSince('not-a-date')).toBe(0);
      expect(daysSince('2026-xx-01')).toBe(0);
    });

    it('今天返回 0', () => {
      const now = new Date();
      const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      expect(daysSince(today)).toBe(0);
    });

    it('昨天返回 1', () => {
      const d = new Date();
      d.setDate(d.getDate() - 1);
      const y = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      expect(daysSince(y)).toBe(1);
    });

    it('明天返回 -1', () => {
      const d = new Date();
      d.setDate(d.getDate() + 1);
      const t = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      expect(daysSince(t)).toBe(-1);
    });
  });

  describe('buildTxFilter', () => {
    it('不传 unit 生成 3 个参数', () => {
      const f = buildTxFilter(1, '2026-01-01', '2026-12-31');
      expect(f.params).toEqual([1, '2026-01-01', '2026-12-31']);
      expect(f.where).toContain('t.owner_id=$1');
      expect(f.where).not.toContain('t.unit=');
    });

    it('传 unit 生成 4 个参数', () => {
      const f = buildTxFilter(1, '2026-01-01', '2026-12-31', '销售部');
      expect(f.params).toEqual([1, '2026-01-01', '2026-12-31', '销售部']);
      expect(f.where).toContain('t.unit=$4');
    });

    it('unit="全公司" 不参与过滤', () => {
      const f = buildTxFilter(1, '2026-01-01', '2026-12-31', '全公司');
      expect(f.params).toEqual([1, '2026-01-01', '2026-12-31']);
    });

    it('null unit 不参与过滤', () => {
      const f = buildTxFilter(1, '2026-01-01', '2026-12-31', null);
      expect(f.params).toEqual([1, '2026-01-01', '2026-12-31']);
    });
  });

  describe('normalizeTransactionType', () => {
    it('历史销售类型名归一化为「销售开单」', () => {
      expect(normalizeTransactionType('销售收入')).toBe('销售开单');
    });

    it('历史税金类型名归一化为「税金」', () => {
      expect(normalizeTransactionType('缴纳税金')).toBe('税金');
    });

    it('现行标准类型名原样返回', () => {
      expect(normalizeTransactionType('销售开单')).toBe('销售开单');
      expect(normalizeTransactionType('税金')).toBe('税金');
      expect(normalizeTransactionType('现金支出')).toBe('现金支出');
    });

    it('用户自定义的未知类型原样返回（不做白名单拦截）', () => {
      expect(normalizeTransactionType('办公费_custom')).toBe('办公费_custom');
    });

    it('去除首尾空白后再匹配别名', () => {
      expect(normalizeTransactionType('  销售收入 ')).toBe('销售开单');
    });
  });

  describe('fmtCny', () => {
    it('正数加 ¥ 前缀 + 千分位', () => {
      expect(fmtCny(1234)).toBe('¥1,234');
      expect(fmtCny(1000000)).toBe('¥1,000,000');
    });

    it('0 返回 ¥0', () => {
      expect(fmtCny(0)).toBe('¥0');
    });

    it('小数四舍五入', () => {
      expect(fmtCny(99.6)).toBe('¥100');
      expect(fmtCny(99.4)).toBe('¥99');
    });

    it('负数仍加 ¥', () => {
      expect(fmtCny(-100)).toBe('¥-100');
    });

    it('非数字返回 0', () => {
      expect(fmtCny(NaN)).toBe('¥0');
      expect(fmtCny('abc' as any)).toBe('¥0');
    });
  });
});

import { vi } from 'vitest';