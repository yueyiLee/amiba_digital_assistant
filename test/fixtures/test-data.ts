/**
 * test/fixtures/test-data.ts — 测试数据集定义 + seedTestData()
 *
 * 为全部 17 张数据库表生成充足、真实、具备业务语义的测试数据。
 *
 * 数据量：
 * - users: 2（tester + other 测试跨用户隔离）
 * - settings: 4
 * - categories: 21（服装行业默认）
 * - expense_items: 14
 * - expense_types: 8
 * - customers: 10（5 公司 + 5 个人）
 * - products: 20（覆盖各品类）
 * - inventory: 20
 * - services: 8
 * - employees: 12（10 active + 2 left）
 * - employee_status_history: 24（每人 2 条）
 * - work_hours: 36（12 人 × 3 个月）
 * - salaries: 36（12 人 × 3 个月）
 * - contracts: 12（8 销售 + 2 采购 + 2 加工）
 * - contract_items: ~30
 * - contract_services: ~15
 * - transactions: 60
 *
 * 时间范围：当前日期之前 3 个月（动态生成，避免长期漂移）。
 *
 * 公开函数：
 * - seedTestData(db, uid, otherUid?): 返回测试上下文 { uid, otherUid, ...ids }
 */
import { sql } from 'drizzle-orm';
import type { DrizzleDb } from '../../src/drizzle/db';
import { users } from '../../src/drizzle/schema/users';
import { customers } from '../../src/drizzle/schema/customers';
import { products } from '../../src/drizzle/schema/products';
import { inventory } from '../../src/drizzle/schema/inventory';
import { contracts, contractItems, contractServices } from '../../src/drizzle/schema/contracts';
import { services } from '../../src/drizzle/schema/services';
import { employees, employeeStatusHistory } from '../../src/drizzle/schema/employees';
import { workHours } from '../../src/drizzle/schema/work-hours';
import { salaries } from '../../src/drizzle/schema/salaries';
import { transactions } from '../../src/drizzle/schema/transactions';
import { settings } from '../../src/drizzle/schema/settings';
import { categories } from '../../src/drizzle/schema/categories';
import { expenseItems } from '../../src/drizzle/schema/expense-items';
import { expenseTypes } from '../../src/drizzle/schema/expense-types';
import { createTestUser } from '../helpers/auth';
import { DEFAULT_CATEGORIES, DEFAULT_EXPENSE_ITEMS, DEFAULT_EXPENSE_TYPES } from '../../src/seed';
import bcrypt from 'bcryptjs';

// ===== 字典数据 =====
// 分类/支出项/收支类型直接复用 seed.ts 的导出常量，避免两份字典漂移

const DEFAULT_SETTINGS: [string, string][] = [
  ['amoeba_enabled', 'true'],
  ['currency', '¥'],
  ['export_format', 'csv'],
  ['units', JSON.stringify(['全公司', '销售部', '生产部', '行政部'])],
];

// ===== 业务数据 =====

interface CustomerSeed {
  name: string; type: string; contact: string; address: string; notes?: string;
}

const CUSTOMERS: CustomerSeed[] = [
  { name: '张三面料厂', type: '公司', contact: '138-0000-0001', address: '浙江省绍兴市柯桥区', notes: '主力面料供应商' },
  { name: '李四成衣店', type: '个人', contact: '139-0000-0002', address: '浙江省杭州市四季青', notes: '零售客户' },
  { name: '王五贸易行', type: '公司', contact: '137-0000-0003', address: '广东省广州市白马', notes: '广州贸易商' },
  { name: '赵六服装厂', type: '公司', contact: '136-0000-0004', address: '江苏省苏州市', notes: '代加工合作' },
  { name: '钱七精品店', type: '个人', contact: '135-0000-0005', address: '上海市静安区', notes: '高端精品' },
  { name: '孙八制衣厂', type: '公司', contact: '134-0000-0006', address: '广东省东莞市', notes: '代加工合作' },
  { name: '周九时尚', type: '公司', contact: '133-0000-0007', address: '北京市朝阳区', notes: '品牌客户' },
  { name: '吴十电商', type: '公司', contact: '132-0000-0008', address: '浙江省义乌市', notes: '电商渠道' },
  { name: '郑十一独立设计师', type: '个人', contact: '131-0000-0009', address: '上海市徐汇区', notes: '设计师合作' },
  { name: '冯十二夫妇', type: '个人', contact: '130-0000-0010', address: '四川省成都市', notes: '忠实老客户' },
];

interface ProductSeed {
  name: string; brand: string; unit: string; c1: string; c2: string;
  pp: number; sp: number; qty: number; ap: number; warningThreshold: number;
}

const PRODUCTS: ProductSeed[] = [
  { name: '纯棉T恤', brand: '棉尚', unit: '件', c1: '上衣', c2: '短袖', pp: 25, sp: 69, qty: 320, ap: 25, warningThreshold: 50 },
  { name: '长袖衬衫', brand: '棉尚', unit: '件', c1: '上衣', c2: '长袖', pp: 38, sp: 99, qty: 180, ap: 38, warningThreshold: 30 },
  { name: '针织卫衣', brand: '暖绒', unit: '件', c1: '上衣', c2: '卫衣', pp: 38, sp: 99, qty: 80, ap: 38, warningThreshold: 30 },
  { name: '商务衬衫', brand: '绅雅', unit: '件', c1: '上衣', c2: '衬衫', pp: 48, sp: 139, qty: 120, ap: 48, warningThreshold: 25 },
  { name: '牛仔长裤', brand: '酷牛', unit: '件', c1: '裤子', c2: '牛仔裤', pp: 45, sp: 129, qty: 150, ap: 45, warningThreshold: 30 },
  { name: '休闲裤', brand: '酷牛', unit: '件', c1: '裤子', c2: '休闲裤', pp: 35, sp: 99, qty: 200, ap: 35, warningThreshold: 40 },
  { name: '修身西裤', brand: '绅雅', unit: '件', c1: '裤子', c2: '西裤', pp: 55, sp: 169, qty: 90, ap: 55, warningThreshold: 20 },
  { name: '修身风衣', brand: '风行', unit: '件', c1: '外套', c2: '风衣', pp: 80, sp: 259, qty: 40, ap: 80, warningThreshold: 15 },
  { name: '保暖棉服', brand: '风行', unit: '件', c1: '外套', c2: '棉服', pp: 120, sp: 399, qty: 30, ap: 120, warningThreshold: 10 },
  { name: '羽绒服', brand: '风行', unit: '件', c1: '外套', c2: '羽绒服', pp: 180, sp: 599, qty: 25, ap: 180, warningThreshold: 10 },
  { name: '连衣裙', brand: '雅裳', unit: '件', c1: '裙装', c2: '连衣裙', pp: 65, sp: 199, qty: 70, ap: 65, warningThreshold: 20 },
  { name: '半身裙', brand: '雅裳', unit: '件', c1: '裙装', c2: '半身裙', pp: 45, sp: 139, qty: 90, ap: 45, warningThreshold: 20 },
  { name: '羊毛毛衣', brand: '暖绒', unit: '件', c1: '针织', c2: '毛衣', pp: 75, sp: 229, qty: 60, ap: 75, warningThreshold: 15 },
  { name: '针织衫', brand: '暖绒', unit: '件', c1: '针织', c2: '针织衫', pp: 55, sp: 169, qty: 80, ap: 55, warningThreshold: 20 },
  { name: '帆布腰带', brand: '皮革记', unit: '件', c1: '配饰', c2: '皮带', pp: 8, sp: 29, qty: 200, ap: 8, warningThreshold: 50 },
  { name: '棒球帽', brand: '帽客', unit: '件', c1: '配饰', c2: '帽子', pp: 12, sp: 39, qty: 150, ap: 12, warningThreshold: 30 },
  { name: '羊毛围巾', brand: '暖绒', unit: '件', c1: '配饰', c2: '围巾', pp: 18, sp: 59, qty: 100, ap: 18, warningThreshold: 25 },
  { name: '纯棉袜子', brand: '棉尚', unit: '双', c1: '配饰', c2: '袜子', pp: 5, sp: 19, qty: 500, ap: 5, warningThreshold: 100 },
  { name: '纯棉纱线', brand: '原材坊', unit: 'kg', c1: '原材料', c2: '纱线', pp: 30, sp: 50, qty: 1000, ap: 30, warningThreshold: 200 },
  { name: '坯布', brand: '原材坊', unit: 'm', c1: '原材料', c2: '坯布', pp: 12, sp: 20, qty: 2000, ap: 12, warningThreshold: 500 },
];

interface ServiceSeed {
  name: string; referenceCost: number; note: string;
}

const SERVICES: ServiceSeed[] = [
  { name: '染色服务', referenceCost: 2.5, note: '按米计费的染色加工' },
  { name: '设计打样', referenceCost: 60, note: '款式设计打样' },
  { name: '物流配送', referenceCost: 8, note: '同城配送费' },
  { name: '质检服务', referenceCost: 30, note: '产品质检' },
  { name: '包装服务', referenceCost: 5, note: '礼盒包装' },
  { name: '印花服务', referenceCost: 15, note: 'LOGO 印花' },
  { name: '刺绣服务', referenceCost: 25, note: '图案刺绣' },
  { name: '咨询服务', referenceCost: 200, note: '时尚趋势咨询' },
];

interface EmployeeSeed {
  name: string; position: string; rate: number; joinDate: string; status?: string; leaveDate?: string;
}

const EMPLOYEES: EmployeeSeed[] = [
  { name: '张师傅', position: '裁剪工', rate: 35, joinDate: '2024-03-01', status: 'active' },
  { name: '李师傅', position: '缝纫工', rate: 30, joinDate: '2024-05-15', status: 'active' },
  { name: '王小妹', position: '包装工', rate: 25, joinDate: '2025-01-10', status: 'active' },
  { name: '赵主管', position: '生产主管', rate: 45, joinDate: '2023-06-01', status: 'active' },
  { name: '陈设计师', position: '设计师', rate: 60, joinDate: '2024-08-20', status: 'active' },
  { name: '孙质检员', position: '质检员', rate: 32, joinDate: '2024-11-05', status: 'active' },
  { name: '吴销售', position: '销售员', rate: 28, joinDate: '2025-02-18', status: 'active' },
  { name: '周财务', position: '财务', rate: 40, joinDate: '2024-04-10', status: 'active' },
  { name: '钱仓管', position: '仓储管理员', rate: 30, joinDate: '2025-03-12', status: 'active' },
  { name: '郑学徒', position: '缝纫学徒', rate: 20, joinDate: '2025-05-08', status: 'active' },
  { name: '老吴师傅', position: '裁剪工', rate: 38, joinDate: '2023-09-01', status: 'left', leaveDate: '2026-03-31' },
  { name: '冯阿姨', position: '保洁', rate: 22, joinDate: '2024-02-01', status: 'left', leaveDate: '2026-05-20' },
];

// ===== 工具函数 =====

function todayAt(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
}

function fmtDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function fmtMonth(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export interface TestDataContext {
  uid: number;
  otherUid: number;
  customerIds: number[];
  productIds: number[];
  serviceIds: number[];
  employeeIds: number[];
  contractIds: number[];
  months: string[];
  /** 按名称查找 id（fixtures 名称固定，比依赖插入顺序的下标引用更稳定） */
  customerIdByName: (name: string) => number;
  productIdByName: (name: string) => number;
  serviceIdByName: (name: string) => number;
  employeeIdByName: (name: string) => number;
  contractIdByNo: (contractNo: string) => number;
}

// ===== 主函数 =====

/**
 * 生成完整测试数据集。
 * 创建两个用户（主用户 + 副用户用于跨用户隔离测试），按拓扑顺序插入数据。
 * 返回上下文包含所有关键 ID，方便测试用例引用。
 */
export async function seedTestData(db: DrizzleDb): Promise<TestDataContext> {
  // 1. 用户
  const hash = bcrypt.hashSync('test1234', 4);
  const mainUser = await db.insert(users).values({
    username: `tester_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
    passwordHash: hash,
    displayName: '测试用户',
    role: 'admin',
    companyName: '测试经营有限公司',
  }).returning({ id: users.id });

  const otherUser = await createTestUser(db, {
    username: `other_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
    password: 'other1234',
    role: 'admin',
    displayName: '另一用户',
    companyName: '另一公司',
  });

  const uid = mainUser[0].id;
  const otherUid = otherUser.id;

  // 2. 字典数据
  for (const [k, v] of DEFAULT_SETTINGS) {
    await db.insert(settings).values({ ownerId: uid, key: k, value: v });
  }
  for (const [l1, l2] of DEFAULT_CATEGORIES) {
    await db.insert(categories).values({ ownerId: uid, level1: l1, level2: l2 });
  }
  for (const [kind, name] of DEFAULT_EXPENSE_ITEMS) {
    await db.insert(expenseItems).values({ ownerId: uid, kind, name });
  }
  for (const [name, direction, lc, lp, lcat] of DEFAULT_EXPENSE_TYPES) {
    await db.insert(expenseTypes).values({
      ownerId: uid, name, direction, linkCustomer: lc, linkProduct: lp, linkCat: lcat, enabled: true,
    });
  }

  // 3. 客户
  const customerIds: number[] = [];
  for (const c of CUSTOMERS) {
    const r = await db.insert(customers).values({
      name: c.name, type: c.type, contact: c.contact, address: c.address,
      notes: c.notes || '', ownerId: uid,
    }).returning({ id: customers.id });
    customerIds.push(r[0].id);
  }
  // 给另一用户也创建一个客户（验证 owner_id 隔离）
  await db.insert(customers).values({
    name: '其他用户的客户', type: '公司', contact: '000-0000-0000', address: '某地',
    notes: '不应出现在主用户查询中', ownerId: otherUid,
  });

  // 4. 商品 + 库存
  const productIds: number[] = [];
  for (const p of PRODUCTS) {
    const r = await db.insert(products).values({
      name: p.name, brand: p.brand, unit: p.unit, category1: p.c1, category2: p.c2,
      purchasePrice: p.pp, salePrice: p.sp, warningThreshold: p.warningThreshold, ownerId: uid,
    }).returning({ id: products.id });
    productIds.push(r[0].id);
    await db.insert(inventory).values({
      productId: r[0].id, quantity: p.qty, avgPrice: p.ap, ownerId: uid,
    });
  }

  // 5. 服务
  const serviceIds: number[] = [];
  for (const s of SERVICES) {
    const r = await db.insert(services).values({
      name: s.name, referenceCost: s.referenceCost, note: s.note, ownerId: uid,
    }).returning({ id: services.id });
    serviceIds.push(r[0].id);
  }

  // 6. 员工 + 状态历史
  const employeeIds: number[] = [];
  for (const e of EMPLOYEES) {
    const r = await db.insert(employees).values({
      name: e.name, position: e.position, hourlyRate: e.rate, joinDate: e.joinDate,
      status: e.status || 'active', leaveDate: e.leaveDate || '', ownerId: uid,
    }).returning({ id: employees.id });
    employeeIds.push(r[0].id);

    // 入职历史
    await db.insert(employeeStatusHistory).values({
      employeeId: r[0].id, status: 'active', changeType: 'onboard',
      position: e.position, hourlyRate: e.rate, changedDate: e.joinDate, note: '入职登记', ownerId: uid,
    });
    // 第二条历史：转正/调岗/离职
    if (e.status === 'left') {
      await db.insert(employeeStatusHistory).values({
        employeeId: r[0].id, status: 'left', changeType: 'resign',
        position: e.position, hourlyRate: e.rate, changedDate: e.leaveDate!, note: '离职', ownerId: uid,
      });
    } else {
      // 模拟 6 个月后转正
      const promoteDate = new Date(e.joinDate);
      promoteDate.setMonth(promoteDate.getMonth() + 6);
      await db.insert(employeeStatusHistory).values({
        employeeId: r[0].id, status: 'active', changeType: 'promote',
        position: e.position, hourlyRate: e.rate + 5, changedDate: fmtDate(promoteDate),
        note: '转正并调薪', ownerId: uid,
      });
    }
  }

  // 7. 工时（最近 3 个月）和工资
  const months: string[] = [
    fmtMonth(todayAt(60)),
    fmtMonth(todayAt(30)),
    fmtMonth(todayAt(0)),
  ];
  const hoursPattern = [80, 90, 70, 88, 95, 75, 92, 86, 78, 90, 70, 85];
  const ratePattern = EMPLOYEES.map((e) => e.rate);

  const whRows = [];
  for (let m = 0; m < months.length; m++) {
    for (let i = 0; i < employeeIds.length; i++) {
      whRows.push({
        employeeId: employeeIds[i],
        hours: hoursPattern[i] + (m * 2),
        month: months[m],
        ownerId: uid,
      });
    }
  }
  await db.insert(workHours).values(whRows);

  const salaryRows = [];
  for (let m = 0; m < months.length; m++) {
    for (let i = 0; i < employeeIds.length; i++) {
      // 工资 = 工时 * 时薪 + 基础奖金 500
      const basePay = whRows[m * employeeIds.length + i].hours * ratePattern[i];
      salaryRows.push({
        employeeId: employeeIds[i],
        amount: Math.round(basePay + 500),
        month: months[m],
        ownerId: uid,
      });
    }
  }
  await db.insert(salaries).values(salaryRows);

  // 8. 合同（12 个：8 销售 + 2 采购 + 2 加工）
  const contractIds: number[] = [];
  const contractsSpec: Array<{
    no: string; custIdx: number; amount: number; status: string;
    daysAgo: number; endDaysOffset: number; direction: string; note: string;
  }> = [
    // 销售合同
    { no: 'HT-2026-001', custIdx: 0, amount: 12000, status: '进行中', daysAgo: 28, endDaysOffset: 20, direction: 'sale', note: '纯棉面料订单' },
    { no: 'HT-2026-002', custIdx: 1, amount: 8500, status: '进行中', daysAgo: 25, endDaysOffset: 15, direction: 'sale', note: '成衣批发' },
    { no: 'HT-2026-003', custIdx: 2, amount: 15000, status: '已完成', daysAgo: 20, endDaysOffset: -5, direction: 'sale', note: '广州贸易订单' },
    { no: 'HT-2026-004', custIdx: 3, amount: 22000, status: '进行中', daysAgo: 18, endDaysOffset: 30, direction: 'sale', note: '代加工订单' },
    { no: 'HT-2026-005', custIdx: 4, amount: 9800, status: '已完成', daysAgo: 15, endDaysOffset: -2, direction: 'sale', note: '精品店采购' },
    { no: 'HT-2026-006', custIdx: 5, amount: 18800, status: '进行中', daysAgo: 12, endDaysOffset: 25, direction: 'sale', note: '代加工大单' },
    { no: 'HT-2026-007', custIdx: 6, amount: 35000, status: '进行中', daysAgo: 10, endDaysOffset: 45, direction: 'sale', note: '品牌订单' },
    { no: 'HT-2026-008', custIdx: 7, amount: 6800, status: '已取消', daysAgo: 8, endDaysOffset: 60, direction: 'sale', note: '电商订单取消' },
    // 采购合同
    { no: 'HT-2026-P01', custIdx: 0, amount: 15000, status: '已完成', daysAgo: 22, endDaysOffset: -10, direction: 'purchase', note: '面料采购' },
    { no: 'HT-2026-P02', custIdx: 3, amount: 9800, status: '进行中', daysAgo: 6, endDaysOffset: 30, direction: 'purchase', note: '辅料采购' },
    // 加工合同
    { no: 'HT-2026-W01', custIdx: 3, amount: 6500, status: '已完成', daysAgo: 14, endDaysOffset: -8, direction: 'processing', note: '染色加工' },
    { no: 'HT-2026-W02', custIdx: 5, amount: 4200, status: '进行中', daysAgo: 4, endDaysOffset: 20, direction: 'processing', note: '印花加工' },
  ];

  for (const cs of contractsSpec) {
    const sd = fmtDate(todayAt(cs.daysAgo));
    const ed = cs.endDaysOffset > 0
      ? fmtDate(todayAt(-cs.endDaysOffset))
      : fmtDate(todayAt(-cs.endDaysOffset));
    const r = await db.insert(contracts).values({
      contractNo: cs.no,
      customerId: customerIds[cs.custIdx],
      amount: cs.amount,
      status: cs.status,
      startDate: sd,
      endDate: ed,
      date: sd,
      direction: cs.direction,
      note: cs.note,
      ownerId: uid,
    }).returning({ id: contracts.id });
    contractIds.push(r[0].id);

    // 添加合同明细（每合同 2-3 个商品）
    const numItems = 2 + Math.floor(Math.random() * 2);
    const selectedProducts = new Set<number>();
    let totalItems = 0;
    for (let i = 0; i < numItems && totalItems < productIds.length; i++) {
      const pid = productIds[(cs.custIdx * 3 + i * 5) % productIds.length];
      if (selectedProducts.has(pid)) continue;
      selectedProducts.add(pid);
      const qty = 50 + Math.floor(Math.random() * 150);
      const price = 30 + Math.floor(Math.random() * 100);
      const amount = qty * price;
      await db.insert(contractItems).values({
        contractId: r[0].id, productId: pid, quantity: qty, actualPrice: price, amount, ownerId: uid,
      });
      totalItems++;
    }

    // 部分合同附加服务
    if (cs.direction === 'sale' && cs.amount > 10000 && Math.random() > 0.4) {
      const svcIdx = cs.custIdx % serviceIds.length;
      await db.insert(contractServices).values({
        contractId: r[0].id, serviceId: serviceIds[svcIdx],
        serviceName: SERVICES[svcIdx].name, amount: 200 + cs.custIdx * 50, ownerId: uid,
      });
    }
  }

  // 9. 收支流水（60 条：覆盖 3 个月，多种类型）
  const txTypes = ['销售收入', '销售收入', '销售收入', '现金收入', '其他收入',
                   '材料采购', '材料采购', '委托加工', '杂费支出', '杂费支出', '税金', '现金支出'];
  const units = ['全公司', '销售部', '生产部', '行政部'];
  const txRows = [];
  for (let i = 0; i < 60; i++) {
    const type = txTypes[i % txTypes.length];
    const isIncome = type === '销售收入' || type === '现金收入' || type === '其他收入';
    const base = isIncome ? 1500 : 800;
    const variance = Math.floor(Math.random() * 5000);
    const amount = isIncome ? base + variance : -(base + variance);
    const custIdx = isIncome ? i % customerIds.length : i % customerIds.length;
    txRows.push({
      amount,
      type,
      unit: units[i % units.length],
      customerId: customerIds[custIdx],
      productId: type === '销售收入' ? productIds[i % productIds.length] : null,
      contractId: isIncome && i < 30 ? contractIds[i % contractIds.length] : null,
      date: fmtDate(todayAt(Math.floor(i * 1.5))),
      note: `${type} 第 ${i + 1} 笔`,
      category: type === '杂费支出' ? DEFAULT_EXPENSE_ITEMS[i % DEFAULT_EXPENSE_ITEMS.length][1] : '',
      ownerId: uid,
    });
  }
  // 分批插入避免 SQL 太大
  for (let i = 0; i < txRows.length; i += 30) {
    await db.insert(transactions).values(txRows.slice(i, i + 30));
  }

  // 名称 → id 查找表（CUSTOMERS/PRODUCTS/SERVICES/EMPLOYEES 名称固定）
  const customerIdByName = (name: string): number => {
    const idx = CUSTOMERS.findIndex((c) => c.name === name);
    if (idx < 0) throw new Error(`fixture 客户不存在: ${name}`);
    return customerIds[idx];
  };
  const productIdByName = (name: string): number => {
    const idx = PRODUCTS.findIndex((p) => p.name === name);
    if (idx < 0) throw new Error(`fixture 商品不存在: ${name}`);
    return productIds[idx];
  };
  const serviceIdByName = (name: string): number => {
    const idx = SERVICES.findIndex((s) => s.name === name);
    if (idx < 0) throw new Error(`fixture 服务不存在: ${name}`);
    return serviceIds[idx];
  };
  const employeeIdByName = (name: string): number => {
    const idx = EMPLOYEES.findIndex((e) => e.name === name);
    if (idx < 0) throw new Error(`fixture 员工不存在: ${name}`);
    return employeeIds[idx];
  };
  const contractIdByNo = (contractNo: string): number => {
    const idx = contractsSpec.findIndex((cs) => cs.no === contractNo);
    if (idx < 0) throw new Error(`fixture 合同不存在: ${contractNo}`);
    return contractIds[idx];
  };

  return {
    uid,
    otherUid,
    customerIds,
    productIds,
    serviceIds,
    employeeIds,
    contractIds,
    months,
    customerIdByName,
    productIdByName,
    serviceIdByName,
    employeeIdByName,
    contractIdByNo,
  };
}