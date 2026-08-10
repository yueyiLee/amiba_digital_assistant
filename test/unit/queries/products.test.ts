/**
 * test/unit/queries/products.test.ts — 商品查询层单元测试
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import {
  setupTestApp, teardownTestApp, seedTestData,
  getDb,
  type TestAppContext, type TestDataContext,
} from '../../setup';
import {
  listProducts, findProductById, createProduct, updateProduct, deleteProduct,
} from '../../../src/drizzle/queries/products.queries';

describe('queries/products', () => {
  let ctx: TestAppContext;
  let data: TestDataContext;

  beforeAll(async () => {
    ctx = await setupTestApp();
    data = await seedTestData(getDb());
  }, 30000);

  afterAll(async () => {
    await teardownTestApp(ctx);
  });

  describe('listProducts', () => {
    it('返回商品列表（含库存）', async () => {
      const list = await listProducts(getDb(), data.uid);
      expect(list).toHaveLength(20);
      list.forEach((p) => {
        expect(p.id).toBeGreaterThan(0);
        expect(p.stock).not.toBeNull();
      });
    });

    it('按 id 倒序排列', async () => {
      const list = await listProducts(getDb(), data.uid);
      for (let i = 0; i < list.length - 1; i++) {
        expect(list[i].id).toBeGreaterThanOrEqual(list[i + 1].id);
      }
    });
  });

  describe('findProductById', () => {
    it('返回匹配商品', async () => {
      const p = await findProductById(getDb(), data.productIds[0], data.uid);
      expect(p).toBeDefined();
      expect(p?.name).toBeTruthy();
    });

    it('错误 owner 返回 null', async () => {
      const p = await findProductById(getDb(), data.productIds[0], data.otherUid);
      expect(p).toBeNull();
    });
  });

  describe('createProduct', () => {
    it('创建商品并返回 ID', async () => {
      const r = await createProduct(getDb(), {
        name: '测试商品', brand: '测试品牌', unit: '件',
        category1: '上衣', category2: '短袖',
        purchasePrice: 50, salePrice: 100, ownerId: data.uid,
      });
      expect(r[0].id).toBeGreaterThan(0);
    });

    it('使用默认值（可选字段）', async () => {
      const r = await createProduct(getDb(), {
        name: '极简商品', category1: '配饰', ownerId: data.uid,
      });
      const p = await findProductById(getDb(), r[0].id, data.uid);
      expect(p?.brand).toBe('');
      expect(p?.unit).toBe('件');
    });
  });

  describe('updateProduct', () => {
    it('更新部分字段（其他字段不变）', async () => {
      const r = await createProduct(getDb(), {
        name: 'A商品', category1: '上衣', purchasePrice: 10, salePrice: 30,
        ownerId: data.uid,
      });
      await updateProduct(getDb(), r[0].id, data.uid, { salePrice: 50 });
      const p = await findProductById(getDb(), r[0].id, data.uid);
      expect(p?.salePrice).toBe(50);
      expect(p?.purchasePrice).toBe(10);
    });
  });

  describe('deleteProduct', () => {
    it('成功删除商品', async () => {
      const r = await createProduct(getDb(), {
        name: '待删除商品', category1: '上衣', ownerId: data.uid,
      });
      await deleteProduct(getDb(), r[0].id, data.uid);
      const p = await findProductById(getDb(), r[0].id, data.uid);
      expect(p).toBeNull();
    });
  });
});