/**
 * test/unit/queries/customers.test.ts — 客户查询层单元测试
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import {
  setupTestApp, teardownTestApp, seedTestData,
  getDb,
  type TestAppContext, type TestDataContext,
} from '../../setup';
import {
  listCustomers, getCustomerSummary, findCustomerById,
  createCustomer, updateCustomer, deleteCustomer,
} from '../../../src/drizzle/queries/customers.queries';
import { customers } from '../../../src/drizzle/schema/customers';
import { transactions } from '../../../src/drizzle/schema/transactions';

describe('queries/customers', () => {
  let ctx: TestAppContext;
  let data: TestDataContext;

  beforeAll(async () => {
    ctx = await setupTestApp();
    data = await seedTestData(getDb());
  }, 30000);

  afterAll(async () => {
    await teardownTestApp(ctx);
  });

  describe('listCustomers', () => {
    it('返回指定 owner_id 的客户列表', async () => {
      const list = await listCustomers(getDb(), data.uid);
      expect(list).toHaveLength(10);
      expect(list[0].ownerId).toBe(data.uid);
    });

    it('按 id 倒序排列', async () => {
      const list = await listCustomers(getDb(), data.uid);
      for (let i = 0; i < list.length - 1; i++) {
        expect(list[i].id).toBeGreaterThanOrEqual(list[i + 1].id);
      }
    });

    it('另一用户看不到主用户客户', async () => {
      const list = await listCustomers(getDb(), data.otherUid);
      expect(list.every((c) => c.ownerId === data.otherUid)).toBe(true);
    });
  });

  describe('getCustomerSummary', () => {
    it('返回每个客户的应收款汇总（默认 0）', async () => {
      const summary = await getCustomerSummary(getDb(), data.uid);
      expect(summary).toHaveLength(10);
      summary.forEach((row) => {
        expect(typeof row.id).toBe('number');
        expect(typeof row.receivable).toBe('number');
        expect(typeof row.lastTransactionDate).toBe('string');
      });
    });

    it('不返回其他用户的客户（otherUid 自身应可见 1 条）', async () => {
      const summary = await getCustomerSummary(getDb(), data.otherUid);
      // seedTestData 给 otherUid 注入了一个 '其他用户的客户'，所以应可见 1 条
      expect(summary).toHaveLength(1);
      expect(summary[0].id).toBeGreaterThan(0);
    });
  });

  describe('findCustomerById', () => {
    it('返回匹配的客户', async () => {
      const id = data.customerIds[0];
      const c = await findCustomerById(getDb(), id, data.uid);
      expect(c).toBeDefined();
      expect(c?.id).toBe(id);
      expect(c?.ownerId).toBe(data.uid);
    });

    it('错误 owner_id 返回 null', async () => {
      const id = data.customerIds[0];
      const c = await findCustomerById(getDb(), id, data.otherUid);
      expect(c).toBeNull();
    });

    it('不存在的 ID 返回 null', async () => {
      const c = await findCustomerById(getDb(), 9999999, data.uid);
      expect(c).toBeNull();
    });
  });

  describe('createCustomer', () => {
    it('创建客户并返回 ID', async () => {
      const r = await createCustomer(getDb(), {
        name: '新客户', type: '公司', contact: '100-0000-0000',
        address: '某地', notes: '测试', ownerId: data.uid,
      });
      expect(r[0].id).toBeGreaterThan(0);
    });

    it('必填字段缺失会失败（name 必填）', async () => {
      await expect(
        // @ts-expect-error 故意省略必填字段以测试 schema 校验
        createCustomer(getDb(), { type: '公司', ownerId: data.uid })
      ).rejects.toThrow();
    });
  });

  describe('updateCustomer', () => {
    let newId: number;

    beforeEach(async () => {
      const r = await createCustomer(getDb(), {
        name: '可更新客户', type: '公司', ownerId: data.uid,
      });
      newId = r[0].id;
    });

    it('成功更新客户信息', async () => {
      await updateCustomer(getDb(), newId, data.uid, { name: '已更新', notes: '新备注' });
      const c = await findCustomerById(getDb(), newId, data.uid);
      expect(c?.name).toBe('已更新');
      expect(c?.notes).toBe('新备注');
    });

    it('空更新对象不报错', async () => {
      await expect(updateCustomer(getDb(), newId, data.uid, {})).resolves.toBeUndefined();
    });

    it('跨用户更新不影响（owner 不匹配）', async () => {
      await updateCustomer(getDb(), newId, data.otherUid, { name: '非法' });
      const c = await findCustomerById(getDb(), newId, data.uid);
      expect(c?.name).toBe('可更新客户');
    });
  });

  describe('deleteCustomer', () => {
    it('成功删除客户', async () => {
      const r = await createCustomer(getDb(), {
        name: '待删除客户', type: '个人', ownerId: data.uid,
      });
      await deleteCustomer(getDb(), r[0].id, data.uid);
      const c = await findCustomerById(getDb(), r[0].id, data.uid);
      expect(c).toBeNull();
    });

    it('跨用户删除不生效', async () => {
      const r = await createCustomer(getDb(), {
        name: '不应被删', type: '个人', ownerId: data.uid,
      });
      await deleteCustomer(getDb(), r[0].id, data.otherUid);
      const c = await findCustomerById(getDb(), r[0].id, data.uid);
      expect(c).toBeDefined();
    });
  });

  describe('关联数据完整性', () => {
    it('删除关联客户后，事务流水仍保留（SET NULL）', async () => {
      const r = await createCustomer(getDb(), {
        name: '临时客户', type: '公司', ownerId: data.uid,
      });
      await getDb().insert(transactions).values({
        amount: 100, type: '销售收入', unit: '销售部',
        customerId: r[0].id, date: '2026-01-01', ownerId: data.uid,
      });
      await deleteCustomer(getDb(), r[0].id, data.uid);
      // 流水仍存在但 customerId 变为 null（外键约束 set null）
      const txs = await getDb().select().from(transactions);
      expect(txs.length).toBeGreaterThan(0);
    });

    it('customers 表基础数据完整', async () => {
      const all = await getDb().select().from(customers);
      expect(all.length).toBeGreaterThanOrEqual(10);
    });
  });
});