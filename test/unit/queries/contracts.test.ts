/**
 * test/unit/queries/contracts.test.ts — 合同查询层单元测试
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import {
  setupTestApp, teardownTestApp, seedTestData,
  getDb,
  type TestAppContext, type TestDataContext,
} from '../../setup';
import {
  listContracts, getContractItemsByContractIds, getContractServicesByContractIds,
  findContractById, createContract, updateContract, deleteContract,
  createContractItem, deleteContractItemsByContract,
  createContractService, deleteContractServicesByContract,
  listServices, findServiceByName, findServiceById, createService, updateService, deleteService,
  suggestContracts,
} from '../../../src/drizzle/queries/contracts.queries';

describe('queries/contracts & services', () => {
  let ctx: TestAppContext;
  let data: TestDataContext;

  beforeAll(async () => {
    ctx = await setupTestApp();
    data = await seedTestData(getDb());
  }, 30000);

  afterAll(async () => {
    await teardownTestApp(ctx);
  });

  describe('listContracts', () => {
    it('返回合同列表（含客户名）', async () => {
      const list = await listContracts(getDb(), data.uid);
      expect(list).toHaveLength(12);
      list.forEach((c) => {
        expect(c.customerName).toBeTruthy();
      });
    });
  });

  describe('findContractById', () => {
    it('返回匹配合同', async () => {
      const c = await findContractById(getDb(), data.contractIds[0], data.uid);
      expect(c).toBeDefined();
      expect(c?.contractNo).toBeTruthy();
    });

    it('错误 owner 返回 null', async () => {
      const c = await findContractById(getDb(), data.contractIds[0], data.otherUid);
      expect(c).toBeNull();
    });
  });

  describe('createContract', () => {
    it('创建合同并返回 ID', async () => {
      const r = await createContract(getDb(), {
        customerId: data.customerIds[0], date: '2026-08-01',
        status: '进行中', direction: 'sale', ownerId: data.uid,
      });
      expect(r[0].id).toBeGreaterThan(0);
    });
  });

  describe('updateContract', () => {
    it('更新合同状态', async () => {
      const r = await createContract(getDb(), {
        customerId: data.customerIds[0], date: '2026-08-01', ownerId: data.uid,
      });
      await updateContract(getDb(), r[0].id, data.uid, { status: '已完成', amount: 5000 });
      const c = await findContractById(getDb(), r[0].id, data.uid);
      expect(c?.status).toBe('已完成');
      expect(c?.amount).toBe(5000);
    });
  });

  describe('deleteContract', () => {
    it('级联删除明细和服务', async () => {
      const r = await createContract(getDb(), {
        customerId: data.customerIds[0], date: '2026-08-01', ownerId: data.uid,
      });
      await createContractItem(getDb(), {
        contractId: r[0].id, productId: data.productIds[0],
        quantity: 10, actualPrice: 20, amount: 200, ownerId: data.uid,
      });
      await createContractService(getDb(), {
        contractId: r[0].id, serviceId: data.serviceIds[0],
        serviceName: '染色服务', amount: 100, ownerId: data.uid,
      });

      await deleteContract(getDb(), r[0].id, data.uid);
      const items = await getContractItemsByContractIds(getDb(), [r[0].id], data.uid);
      const svcs = await getContractServicesByContractIds(getDb(), [r[0].id], data.uid);
      expect(items).toHaveLength(0);
      expect(svcs).toHaveLength(0);
    });
  });

  describe('合同明细/服务批量查询', () => {
    it('空 contractIds 返回空数组', async () => {
      const items = await getContractItemsByContractIds(getDb(), [], data.uid);
      const svcs = await getContractServicesByContractIds(getDb(), [], data.uid);
      expect(items).toHaveLength(0);
      expect(svcs).toHaveLength(0);
    });

    it('返回指定合同的明细/服务', async () => {
      const items = await getContractItemsByContractIds(getDb(), [data.contractIds[0]], data.uid);
      expect(items.length).toBeGreaterThan(0);
      items.forEach((it) => {
        expect(it.contractId).toBe(data.contractIds[0]);
        expect(it.productName).toBeTruthy();
      });
    });
  });

  describe('services CRUD', () => {
    it('listServices 返回服务列表', async () => {
      const list = await listServices(getDb(), data.uid);
      expect(list).toHaveLength(8);
    });

    it('listServices 支持模糊搜索', async () => {
      const list = await listServices(getDb(), data.uid, '染');
      expect(list.every((s) => s.name.includes('染'))).toBe(true);
    });

    it('listServices 转义 LIKE 通配符', async () => {
      // % 在 LIKE 模式中应被转义为字面 %，无任何 name 字段含字面 %，所以返回 0
      const list = await listServices(getDb(), data.uid, '%%');
      expect(list).toHaveLength(0);
    });

    it('createService + findServiceByName + findServiceById', async () => {
      const r = await createService(getDb(), {
        name: '新服务', referenceCost: 50, note: '测试', ownerId: data.uid,
      });
      const byName = await findServiceByName(getDb(), data.uid, '新服务');
      expect(byName?.id).toBe(r[0].id);
      const byId = await findServiceById(getDb(), r[0].id, data.uid);
      expect(byId?.name).toBe('新服务');
    });

    it('updateService 修改信息', async () => {
      const r = await createService(getDb(), {
        name: '旧名', ownerId: data.uid,
      });
      await updateService(getDb(), r[0].id, data.uid, {
        name: '新名', referenceCost: 99, note: '改后',
      });
      const s = await findServiceById(getDb(), r[0].id, data.uid);
      expect(s?.name).toBe('新名');
      expect(s?.referenceCost).toBe(99);
    });

    it('deleteService 删除记录', async () => {
      const r = await createService(getDb(), { name: '待删', ownerId: data.uid });
      await deleteService(getDb(), r[0].id, data.uid);
      const s = await findServiceById(getDb(), r[0].id, data.uid);
      expect(s).toBeNull();
    });
  });

  describe('suggestContracts', () => {
    it('返回合同建议（含商品/服务名聚合）', async () => {
      const list = await suggestContracts(getDb(), data.uid);
      expect(list.length).toBeGreaterThanOrEqual(12);
      list.forEach((c) => {
        expect(typeof c.prodNames).toBe('string');
        expect(typeof c.svcNames).toBe('string');
        expect(c.customerName).toBeTruthy();
      });
    });

    it('按 direction 过滤', async () => {
      const sales = await suggestContracts(getDb(), data.uid, { direction: 'sale' });
      expect(sales.length).toBeGreaterThanOrEqual(8);
      sales.forEach((c) => expect(c.direction).toBe('sale'));
      const purchases = await suggestContracts(getDb(), data.uid, { direction: 'purchase' });
      expect(purchases.length).toBeGreaterThanOrEqual(2);
      purchases.forEach((c) => expect(c.direction).toBe('purchase'));
    });

    it('按 customerId 过滤', async () => {
      const c0 = await suggestContracts(getDb(), data.uid, { customerId: data.customerIds[0] });
      expect(c0.length).toBeGreaterThan(0);
      c0.forEach((c) => {
        expect(c.customerName).toBeTruthy();
      });
    });
  });

  describe('级联行为', () => {
    it('删除合同服务后不影响主合同', async () => {
      const r = await createContract(getDb(), {
        customerId: data.customerIds[0], date: '2026-08-01', ownerId: data.uid,
      });
      await createContractService(getDb(), {
        contractId: r[0].id, serviceId: data.serviceIds[0], serviceName: 'X', amount: 1, ownerId: data.uid,
      });
      await deleteContractServicesByContract(getDb(), r[0].id, data.uid);
      const c = await findContractById(getDb(), r[0].id, data.uid);
      expect(c).toBeDefined();
    });

    it('删除合同明细后不影响主合同', async () => {
      const r = await createContract(getDb(), {
        customerId: data.customerIds[0], date: '2026-08-01', ownerId: data.uid,
      });
      await createContractItem(getDb(), {
        contractId: r[0].id, productId: data.productIds[0],
        quantity: 1, actualPrice: 1, amount: 1, ownerId: data.uid,
      });
      await deleteContractItemsByContract(getDb(), r[0].id, data.uid);
      const c = await findContractById(getDb(), r[0].id, data.uid);
      expect(c).toBeDefined();
    });
  });
});