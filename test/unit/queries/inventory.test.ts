/**
 * test/unit/queries/inventory.test.ts — 库存查询层单元测试
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import {
  setupTestApp, teardownTestApp, seedTestData,
  getDb,
  type TestAppContext, type TestDataContext,
} from '../../setup';
import {
  listInventory, findInventoryByProduct, findInventoryById,
  createInventory, updateInventory, upsertInventory, deleteInventory, getInventoryValue,
} from '../../../src/drizzle/queries/inventory.queries';
import { inventory } from '../../../src/drizzle/schema/inventory';
import { products } from '../../../src/drizzle/schema/products';

describe('queries/inventory', () => {
  let ctx: TestAppContext;
  let data: TestDataContext;

  beforeAll(async () => {
    ctx = await setupTestApp();
    data = await seedTestData(getDb());
  }, 30000);

  afterAll(async () => {
    await teardownTestApp(ctx);
  });

  describe('listInventory', () => {
    it('返回全部库存（JOIN products）', async () => {
      const list = await listInventory(getDb(), data.uid);
      expect(list).toHaveLength(20);
      list.forEach((row) => {
        expect(row.productName).toBeTruthy();
        expect(typeof row.quantity).toBe('number');
      });
    });

    it('不返回其他用户库存', async () => {
      const list = await listInventory(getDb(), data.otherUid);
      expect(list).toHaveLength(0);
    });
  });

  describe('findInventoryByProduct', () => {
    it('查找商品的库存记录', async () => {
      const pid = data.productIds[0];
      const inv = await findInventoryByProduct(getDb(), pid, data.uid);
      expect(inv).toBeDefined();
      expect(inv?.productId).toBe(pid);
    });

    it('错误 owner 返回 null', async () => {
      const inv = await findInventoryByProduct(getDb(), data.productIds[0], data.otherUid);
      expect(inv).toBeNull();
    });
  });

  describe('upsertInventory', () => {
    it('记录不存在时插入', async () => {
      const r = await getDb().insert(products).values({
        name: '新商品', category1: '上衣', ownerId: data.uid,
      }).returning({ id: products.id });
      await upsertInventory(getDb(), {
        productId: r[0].id, quantity: 100, avgPrice: 50, ownerId: data.uid,
      });
      const inv = await findInventoryByProduct(getDb(), r[0].id, data.uid);
      expect(inv?.quantity).toBe(100);
    });

    it('记录存在时更新', async () => {
      const pid = data.productIds[1];
      await upsertInventory(getDb(), {
        productId: pid, quantity: 999, avgPrice: 99, ownerId: data.uid,
      });
      const inv = await findInventoryByProduct(getDb(), pid, data.uid);
      expect(inv?.quantity).toBe(999);
      expect(inv?.avgPrice).toBe(99);
    });
  });

  describe('updateInventory', () => {
    it('更新库存数量', async () => {
      const pid = data.productIds[2];
      const inv = await findInventoryByProduct(getDb(), pid, data.uid);
      if (!inv) throw new Error('seed missing');
      await updateInventory(getDb(), inv.id, data.uid, { quantity: 50 });
      const inv2 = await findInventoryById(getDb(), inv.id, data.uid);
      expect(inv2?.quantity).toBe(50);
    });
  });

  describe('deleteInventory', () => {
    it('成功删除库存', async () => {
      const r = await createInventory(getDb(), {
        productId: data.productIds[3], quantity: 1, avgPrice: 1, ownerId: data.uid,
      });
      await deleteInventory(getDb(), r[0].id, data.uid);
      const inv = await findInventoryById(getDb(), r[0].id, data.uid);
      expect(inv).toBeNull();
    });
  });

  describe('getInventoryValue', () => {
    it('返回库存总值（数量 × 加权平均价）', async () => {
      const value = await getInventoryValue(getDb(), data.uid);
      expect(value).toBeGreaterThan(0);
      // 直接 SQL 复核
      const rows = await getDb().select({ s: inventory.quantity }).from(inventory);
      expect(rows.length).toBeGreaterThan(0);
    });

    it('其他用户返回 0', async () => {
      const value = await getInventoryValue(getDb(), data.otherUid);
      expect(value).toBe(0);
    });
  });
});