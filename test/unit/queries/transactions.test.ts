/**
 * test/unit/queries/transactions.test.ts — 收支流水/支出项/收支类型 单元测试
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import {
  setupTestApp, teardownTestApp, seedTestData,
  getDb,
  type TestAppContext, type TestDataContext,
} from '../../setup';
import {
  listTransactions, findTransactionById, createTransaction, updateTransaction, deleteTransaction,
  getContractDisplayNames,
  listExpenseItems, findExpenseItemByKindName, findExpenseItemById, createExpenseItem, updateExpenseItem, deleteExpenseItem,
  listExpenseTypes, findExpenseTypeById, findExpenseTypeByNameDir, createExpenseType, updateExpenseType, deleteExpenseType,
  deleteAllByOwner,
} from '../../../src/drizzle/queries/transactions.queries';
import { transactions } from '../../../src/drizzle/schema/transactions';

describe('queries/transactions', () => {
  let ctx: TestAppContext;
  let data: TestDataContext;

  beforeAll(async () => {
    ctx = await setupTestApp();
    data = await seedTestData(getDb());
  }, 30000);

  afterAll(async () => {
    await teardownTestApp(ctx);
  });

  describe('listTransactions', () => {
    it('返回全部流水（默认无过滤）', async () => {
      const list = await listTransactions(getDb(), data.uid);
      expect(list.length).toBe(60);
    });

    it('按 unit 过滤', async () => {
      const list = await listTransactions(getDb(), data.uid, { unit: '销售部' });
      expect(list.length).toBeGreaterThan(0);
      list.forEach((t) => expect(t.unit).toBe('销售部'));
    });

    it('按 type 过滤', async () => {
      const sales = await listTransactions(getDb(), data.uid, { type: '销售收入' });
      expect(sales.length).toBeGreaterThan(0);
      sales.forEach((t) => expect(t.type).toBe('销售收入'));
    });

    it('按日期范围过滤', async () => {
      const list = await listTransactions(getDb(), data.uid, {
        startDate: '2026-01-01', endDate: '2026-12-31',
      });
      expect(list.length).toBeGreaterThan(0);
    });

    it('unit=全部单元 不参与过滤', async () => {
      const all = await listTransactions(getDb(), data.uid);
      const filtered = await listTransactions(getDb(), data.uid, { unit: '全部单元' });
      expect(filtered.length).toBe(all.length);
    });
  });

  describe('CRUD', () => {
    it('createTransaction 创建流水', async () => {
      const r = await createTransaction(getDb(), {
        amount: 1000, type: '销售收入', unit: '销售部',
        customerId: data.customerIds[0], date: '2026-08-01', ownerId: data.uid,
      });
      expect(r[0].id).toBeGreaterThan(0);
    });

    it('updateTransaction 修改金额', async () => {
      const r = await createTransaction(getDb(), {
        amount: 1000, type: '销售收入', date: '2026-08-01', ownerId: data.uid,
      });
      await updateTransaction(getDb(), r[0].id, data.uid, { amount: 2000, note: '改后' });
      const t = await findTransactionById(getDb(), r[0].id, data.uid);
      expect(t?.amount).toBe(2000);
      expect(t?.note).toBe('改后');
    });

    it('deleteTransaction 删除', async () => {
      const r = await createTransaction(getDb(), {
        amount: 1, type: '销售收入', date: '2026-08-01', ownerId: data.uid,
      });
      await deleteTransaction(getDb(), r[0].id, data.uid);
      const t = await findTransactionById(getDb(), r[0].id, data.uid);
      expect(t).toBeNull();
    });

    it('空 update 不报错', async () => {
      const r = await createTransaction(getDb(), {
        amount: 1, type: '销售收入', date: '2026-08-01', ownerId: data.uid,
      });
      await expect(updateTransaction(getDb(), r[0].id, data.uid, {})).resolves.toBeUndefined();
    });
  });

  describe('getContractDisplayNames', () => {
    it('空数组返回空对象', async () => {
      const map = await getContractDisplayNames(getDb(), []);
      expect(map).toEqual({});
    });

    it('返回合同展示名映射', async () => {
      const map = await getContractDisplayNames(getDb(), [data.contractIds[0]]);
      expect(map[data.contractIds[0]]).toBeDefined();
      expect(map[data.contractIds[0]].display_name).toContain('-');
      expect(map[data.contractIds[0]].direction).toBeTruthy();
    });
  });

  describe('expense_items', () => {
    it('listExpenseItems 返回全部', async () => {
      const list = await listExpenseItems(getDb(), data.uid);
      expect(list).toHaveLength(14);
    });

    it('CRUD', async () => {
      const r = await createExpenseItem(getDb(), {
        ownerId: data.uid, kind: 'misc', name: '新支出项', note: 'test',
      });
      const found = await findExpenseItemByKindName(getDb(), data.uid, 'misc', '新支出项');
      expect(found?.id).toBe(r[0].id);

      const byId = await findExpenseItemById(getDb(), r[0].id, data.uid);
      expect(byId?.name).toBe('新支出项');

      await updateExpenseItem(getDb(), r[0].id, data.uid, { name: '改名', note: '改后' });
      const updated = await findExpenseItemById(getDb(), r[0].id, data.uid);
      expect(updated?.name).toBe('改名');

      await deleteExpenseItem(getDb(), r[0].id, data.uid);
      const deleted = await findExpenseItemById(getDb(), r[0].id, data.uid);
      expect(deleted).toBeNull();
    });
  });

  describe('expense_types', () => {
    it('listExpenseTypes 返回全部', async () => {
      const list = await listExpenseTypes(getDb(), data.uid);
      expect(list).toHaveLength(8);
    });

    it('按 direction 过滤', async () => {
      const expenses = await listExpenseTypes(getDb(), data.uid, { direction: 'expense' });
      expect(expenses).toHaveLength(5);
    });

    it('CRUD', async () => {
      const r = await createExpenseType(getDb(), {
        ownerId: data.uid, name: '新类型', direction: 'expense',
        linkCustomer: false, linkProduct: false, linkCat: 'misc',
      });
      const byId = await findExpenseTypeById(getDb(), r[0].id, data.uid);
      expect(byId?.name).toBe('新类型');

      const byName = await findExpenseTypeByNameDir(getDb(), data.uid, '新类型', 'expense');
      expect(byName?.id).toBe(r[0].id);

      await updateExpenseType(getDb(), r[0].id, data.uid, { enabled: false });
      const updated = await findExpenseTypeById(getDb(), r[0].id, data.uid);
      expect(updated?.enabled).toBe(false);

      await deleteExpenseType(getDb(), r[0].id, data.uid);
      const deleted = await findExpenseTypeById(getDb(), r[0].id, data.uid);
      expect(deleted).toBeNull();
    });

    it('同名同方向不允许重复（unique 约束）', async () => {
      await createExpenseType(getDb(), {
        ownerId: data.uid, name: '重复类型', direction: 'expense',
      });
      await expect(
        createExpenseType(getDb(), {
          ownerId: data.uid, name: '重复类型', direction: 'expense',
        })
      ).rejects.toThrow();
    });
  });

  describe('deleteAllByOwner 事务级清理', () => {
    it('清理指定 owner 的全部数据（事务）', async () => {
      await deleteAllByOwner(getDb(), data.otherUid);
      const rows = await getDb().select().from(transactions);
      expect(rows.every((r) => r.ownerId === data.uid)).toBe(true);
    });
  });
});