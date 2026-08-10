/**
 * test/unit/ai/tools.test.ts — AI 工具处理器单元测试
 *
 * 通过 mock ai/api-client，覆盖 TOOL_HANDLERS 中各工具的成功/失败路径，
 * 验证参数组装、状态码判断、关键词过滤等逻辑。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

// vi.hoisted 声明被 vi.mock 工厂引用（工厂会被提升到文件顶部）
const { apiMock } = vi.hoisted(() => ({
  apiMock: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    del: vi.fn(),
  },
}));

vi.mock('../../../src/ai/api-client', () => apiMock);

import { TOOL_HANDLERS } from '../../../src/ai/tools';

const TOKEN = 'test-token';

beforeEach(() => {
  vi.clearAllMocks();
});

describe('get_dashboard', () => {
  it('本月看板成功（含工时）', async () => {
    apiMock.get.mockImplementation(async (path: string) => {
      if (path === '/api/transactions') {
        return { status: 200, data: [{ type: '销售收入', amount: 1000 }, { type: '材料采购', amount: -300 }] };
      }
      if (path === '/api/workhours') {
        return { status: 200, data: [{ hours: 100, hourly_rate: 30 }] };
      }
      throw new Error('unexpected path ' + path);
    });
    const r = await TOOL_HANDLERS.get_dashboard({ period: 'month' }, TOKEN);
    expect(r.success).toBe(true);
    const data = r.data as Record<string, unknown>;
    expect((data.core as Record<string, unknown>).addedValue).toBe(700);
    expect((data.labor as Record<string, unknown>).totalHours).toBe(100);
  });

  it('交易接口失败返回错误', async () => {
    apiMock.get.mockResolvedValue({ status: 500, data: { error: '服务异常' } });
    const r = await TOOL_HANDLERS.get_dashboard({}, TOKEN);
    expect(r.success).toBe(false);
    expect(r.message).toContain('服务异常');
  });
});

describe('get_transactions', () => {
  it('按条件过滤并返回记录', async () => {
    apiMock.get.mockResolvedValue({ status: 200, data: [{ id: 1 }, { id: 2 }] });
    const r = await TOOL_HANDLERS.get_transactions({ type: '销售收入', unit: '销售部' }, TOKEN);
    expect(r.success).toBe(true);
    expect((r.data as unknown[]).length).toBe(2);
    expect(apiMock.get).toHaveBeenCalledWith('/api/transactions', { type: '销售收入', unit: '销售部' }, TOKEN);
  });
});

describe('add_transaction', () => {
  it('带客户和商品名时先查 ID 再提交', async () => {
    apiMock.get.mockImplementation(async (path: string) => {
      if (path === '/api/customers') return { status: 200, data: [{ id: 7, name: '张三面料厂' }] };
      if (path === '/api/products') return { status: 200, data: [{ id: 9, name: '纯棉T恤' }] };
      throw new Error('unexpected path');
    });
    apiMock.post.mockResolvedValue({ status: 200, data: { id: 101 } });
    const r = await TOOL_HANDLERS.add_transaction(
      { amount: 500, type: '销售收入', date: '2026-08-01', customer_name: '张三面料厂', product_name: '纯棉T恤' },
      TOKEN,
    );
    expect(r.success).toBe(true);
    const body = apiMock.post.mock.calls[0][1];
    expect(body.customer_id).toBe(7);
    expect(body.product_id).toBe(9);
    expect(body.amount).toBe(500);
  });

  it('提交失败返回错误', async () => {
    apiMock.get.mockResolvedValue({ status: 200, data: [] });
    apiMock.post.mockResolvedValue({ status: 400, data: { error: '金额必填' } });
    const r = await TOOL_HANDLERS.add_transaction({ amount: 0, type: 'X', date: '2026-08-01' }, TOKEN);
    expect(r.success).toBe(false);
    expect(r.message).toContain('金额必填');
  });
});

describe('update_transaction / delete_transaction', () => {
  it('update 成功', async () => {
    apiMock.put.mockResolvedValue({ status: 200, data: {} });
    const r = await TOOL_HANDLERS.update_transaction({ id: 5, amount: 999 }, TOKEN);
    expect(r.success).toBe(true);
    expect(apiMock.put).toHaveBeenCalledWith('/api/transactions/5', { amount: 999 }, TOKEN);
  });

  it('delete 成功', async () => {
    apiMock.del.mockResolvedValue({ status: 200, data: {} });
    const r = await TOOL_HANDLERS.delete_transaction({ id: 5 }, TOKEN);
    expect(r.success).toBe(true);
  });

  it('update 失败', async () => {
    apiMock.put.mockResolvedValue({ status: 404, data: { error: '不存在' } });
    const r = await TOOL_HANDLERS.update_transaction({ id: 999 }, TOKEN);
    expect(r.success).toBe(false);
  });
});

describe('客户工具', () => {
  it('get_customers 支持关键词过滤', async () => {
    apiMock.get.mockResolvedValue({ status: 200, data: [{ name: '张三面料厂' }, { name: '李四成衣店' }] });
    const r = await TOOL_HANDLERS.get_customers({ keyword: '张三' }, TOKEN);
    expect(r.success).toBe(true);
    expect((r.data as Record<string, unknown>[]).length).toBe(1);
  });

  it('add_customer / update_customer / delete_customer', async () => {
    apiMock.post.mockResolvedValue({ status: 200, data: { id: 3 } });
    const add = await TOOL_HANDLERS.add_customer({ name: '新客户', type: '公司' }, TOKEN);
    expect(add.success).toBe(true);

    apiMock.put.mockResolvedValue({ status: 200, data: {} });
    const upd = await TOOL_HANDLERS.update_customer({ id: 3, name: '改名' }, TOKEN);
    expect(upd.success).toBe(true);

    apiMock.del.mockResolvedValue({ status: 200, data: {} });
    const del = await TOOL_HANDLERS.delete_customer({ id: 3 }, TOKEN);
    expect(del.success).toBe(true);
  });
});

describe('商品工具', () => {
  it('get_products 支持按名称/品牌过滤', async () => {
    apiMock.get.mockResolvedValue({ status: 200, data: [{ name: '纯棉T恤', brand: '棉尚' }, { name: '长袖衬衫', brand: '绅雅' }] });
    const r = await TOOL_HANDLERS.get_products({ keyword: '棉尚' }, TOKEN);
    expect(r.success).toBe(true);
    expect((r.data as unknown[]).length).toBe(1);
  });

  it('add_product 组装字段', async () => {
    apiMock.post.mockResolvedValue({ status: 200, data: { id: 1 } });
    const r = await TOOL_HANDLERS.add_product({ name: '新商品', category1: '上衣', purchase_price: 10, sale_price: 20 }, TOKEN);
    expect(r.success).toBe(true);
    const body = apiMock.post.mock.calls[0][1];
    expect(body.unit).toBe('件');
  });
});

describe('库存/合同/员工工具', () => {
  it('update_inventory 成功', async () => {
    apiMock.post.mockResolvedValue({ status: 200, data: {} });
    const r = await TOOL_HANDLERS.update_inventory({ product_id: 1, quantity: 50, avg_price: 10 }, TOKEN);
    expect(r.success).toBe(true);
  });

  it('get_contracts 成功', async () => {
    apiMock.get.mockResolvedValue({ status: 200, data: [{ id: 1 }] });
    const r = await TOOL_HANDLERS.get_contracts({}, TOKEN);
    expect(r.success).toBe(true);
  });

  it('get_employees 支持 status 过滤', async () => {
    apiMock.get.mockResolvedValue({ status: 200, data: [{ status: 'active' }, { status: 'left' }] });
    const r = await TOOL_HANDLERS.get_employees({ status: 'active' }, TOKEN);
    expect((r.data as unknown[]).length).toBe(1);
  });

  it('set_employee_status 离职', async () => {
    apiMock.patch.mockResolvedValue({ status: 200, data: {} });
    const r = await TOOL_HANDLERS.set_employee_status({ employee_id: 2, status: 'left', leave_date: '2026-08-01' }, TOKEN);
    expect(r.success).toBe(true);
    expect(r.message).toContain('离职');
  });

  it('record_work_hours 成功', async () => {
    apiMock.post.mockResolvedValue({ status: 200, data: {} });
    const r = await TOOL_HANDLERS.record_work_hours({ employee_id: 2, hours: 100, month: '2026-08' }, TOKEN);
    expect(r.success).toBe(true);
  });
});

describe('经营分析摘要 / 设置 / 收支类型', () => {
  it('get_analysis_summary 汇总收支', async () => {
    apiMock.get.mockResolvedValue({
      status: 200,
      data: [
        { type: '销售收入', amount: 1000 },
        { type: '现金收入', amount: 400 },
        { type: '材料采购', amount: -200 },
      ],
    });
    const r = await TOOL_HANDLERS.get_analysis_summary({}, TOKEN);
    expect(r.success).toBe(true);
    const d = r.data as Record<string, unknown>;
    expect((d.income as Record<string, unknown>).totalIncome).toBe(1400);
    expect(d.addedValue).toBe(1200);
  });

  it('get_settings / get_expense_types 成功', async () => {
    apiMock.get.mockResolvedValue({ status: 200, data: [{ key: 'currency', value: '¥' }] });
    const s = await TOOL_HANDLERS.get_settings({}, TOKEN);
    expect(s.success).toBe(true);
    const e = await TOOL_HANDLERS.get_expense_types({}, TOKEN);
    expect(e.success).toBe(true);
  });

  it('get_inventory / get_work_hours / get_analysis_summary 失败分支', async () => {
    apiMock.get.mockResolvedValue({ status: 500, data: { error: '数据库错误' } });
    const inv = await TOOL_HANDLERS.get_inventory({}, TOKEN);
    expect(inv.success).toBe(false);
    const wh = await TOOL_HANDLERS.get_work_hours({}, TOKEN);
    expect(wh.success).toBe(false);
    const sum = await TOOL_HANDLERS.get_analysis_summary({}, TOKEN);
    expect(sum.success).toBe(false);
  });
});
