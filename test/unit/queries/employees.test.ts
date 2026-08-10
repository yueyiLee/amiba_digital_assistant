/**
 * test/unit/queries/employees.test.ts — 员工/状态历史/工时/工资 单元测试
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import {
  setupTestApp, teardownTestApp, seedTestData,
  getDb,
  type TestAppContext, type TestDataContext,
} from '../../setup';
import {
  listEmployees, findEmployeeById, createEmployee, updateEmployee, updateEmployeeStatus, deleteEmployee,
  getStatusHistory, getAllStatusHistory, hasStatusHistory, createStatusHistory, updateLatestStatusHistory,
  listWorkHours, findWorkHourById, upsertWorkHour, deleteWorkHour,
  listSalaries, createSalary, deleteSalary,
} from '../../../src/drizzle/queries/employees.queries';

describe('queries/employees', () => {
  let ctx: TestAppContext;
  let data: TestDataContext;

  beforeAll(async () => {
    ctx = await setupTestApp();
    data = await seedTestData(getDb());
  }, 30000);

  afterAll(async () => {
    await teardownTestApp(ctx);
  });

  describe('listEmployees', () => {
    it('返回全部员工（含 active 和 left）', async () => {
      const list = await listEmployees(getDb(), data.uid);
      expect(list).toHaveLength(12);
    });
  });

  describe('CRUD', () => {
    it('createEmployee + findEmployeeById', async () => {
      const r = await createEmployee(getDb(), {
        name: '测试员工', position: '裁剪工', hourlyRate: 30, joinDate: '2026-08-01', ownerId: data.uid,
      });
      const e = await findEmployeeById(getDb(), r[0].id, data.uid);
      expect(e?.name).toBe('测试员工');
    });

    it('updateEmployee 修改岗位', async () => {
      const r = await createEmployee(getDb(), {
        name: 'A员工', position: '缝纫工', hourlyRate: 25, ownerId: data.uid,
      });
      await updateEmployee(getDb(), r[0].id, data.uid, { position: '设计师', hourlyRate: 40 });
      const e = await findEmployeeById(getDb(), r[0].id, data.uid);
      expect(e?.position).toBe('设计师');
      expect(e?.hourlyRate).toBe(40);
    });

    it('updateEmployeeStatus 标记离职', async () => {
      const r = await createEmployee(getDb(), {
        name: 'B员工', position: 'X', hourlyRate: 20, ownerId: data.uid,
      });
      await updateEmployeeStatus(getDb(), r[0].id, data.uid, {
        status: 'left', leaveDate: '2026-08-15',
      });
      const e = await findEmployeeById(getDb(), r[0].id, data.uid);
      expect(e?.status).toBe('left');
      expect(e?.leaveDate).toBe('2026-08-15');
    });

    it('deleteEmployee 级联删除', async () => {
      const r = await createEmployee(getDb(), {
        name: '待删员工', position: 'X', hourlyRate: 1, ownerId: data.uid,
      });
      await deleteEmployee(getDb(), r[0].id, data.uid);
      const e = await findEmployeeById(getDb(), r[0].id, data.uid);
      expect(e).toBeNull();
    });
  });

  describe('状态历史', () => {
    it('getStatusHistory 返回员工状态变更记录', async () => {
      const empId = data.employeeIds[0];
      const history = await getStatusHistory(getDb(), empId, data.uid);
      expect(history).toHaveLength(2);
      expect(history[0].changeType).toBe('onboard');
    });

    it('getAllStatusHistory 返回全员工历史（每人 2 条）', async () => {
      const all = await getAllStatusHistory(getDb(), data.uid);
      // 12 名员工 × 2 条历史 = 24
      expect(all).toHaveLength(24);
    });

    it('hasStatusHistory 检查存在性', async () => {
      const has = await hasStatusHistory(getDb(), data.employeeIds[0], data.uid);
      expect(has).toBe(true);
      const no = await hasStatusHistory(getDb(), 9999999, data.uid);
      expect(no).toBe(false);
    });

    it('createStatusHistory 新增记录', async () => {
      const r = await createEmployee(getDb(), {
        name: 'C员工', position: 'X', hourlyRate: 1, ownerId: data.uid,
      });
      // createEmployee 不会自动写入历史记录，初始为 0
      let history = await getStatusHistory(getDb(), r[0].id, data.uid);
      expect(history).toHaveLength(0);

      await createStatusHistory(getDb(), {
        employeeId: r[0].id, status: 'active', changeType: 'transfer',
        position: '新岗', hourlyRate: 2, changedDate: '2026-08-10',
        note: '调岗', ownerId: data.uid,
      });
      history = await getStatusHistory(getDb(), r[0].id, data.uid);
      expect(history).toHaveLength(1);
      expect(history[0].position).toBe('新岗');
    });

    it('updateLatestStatusHistory 更新最新 active 记录', async () => {
      const empId = data.employeeIds[0];
      await updateLatestStatusHistory(getDb(), empId, data.uid, { position: '最新岗位' });
      const history = await getStatusHistory(getDb(), empId, data.uid);
      // history 已按 changedDate 升序，最后一条即为最新
      expect(history[history.length - 1].position).toBe('最新岗位');
    });
  });

  describe('work_hours', () => {
    it('listWorkHours 返回所有工时', async () => {
      const list = await listWorkHours(getDb(), data.uid);
      expect(list).toHaveLength(36);
    });

    it('listWorkHours 按月份过滤', async () => {
      const month = data.months[0];
      const list = await listWorkHours(getDb(), data.uid, month);
      expect(list).toHaveLength(12);
      list.forEach((wh) => expect(wh.month).toBe(month));
    });

    it('upsertWorkHour 插入新记录', async () => {
      const empId = data.employeeIds[0];
      const month = '2025-01';
      await upsertWorkHour(getDb(), { employeeId: empId, hours: 80, month, ownerId: data.uid });
      const list = await listWorkHours(getDb(), data.uid, month);
      expect(list.find((wh) => wh.employeeId === empId)?.hours).toBe(80);
    });

    it('upsertWorkHour 更新已有记录（同一员工+月）', async () => {
      const empId = data.employeeIds[0];
      const month = '2025-02';
      await upsertWorkHour(getDb(), { employeeId: empId, hours: 100, month, ownerId: data.uid });
      await upsertWorkHour(getDb(), { employeeId: empId, hours: 150, month, ownerId: data.uid });
      const list = await listWorkHours(getDb(), data.uid, month);
      const record = list.find((wh) => wh.employeeId === empId);
      expect(record?.hours).toBe(150);
      // 不应产生重复记录
      expect(list.filter((wh) => wh.employeeId === empId)).toHaveLength(1);
    });

    it('findWorkHourById + deleteWorkHour', async () => {
      const empId = data.employeeIds[0];
      const month = '2025-03';
      await upsertWorkHour(getDb(), { employeeId: empId, hours: 100, month, ownerId: data.uid });
      const list = await listWorkHours(getDb(), data.uid, month);
      const wh = list.find((wh) => wh.employeeId === empId)!;
      await deleteWorkHour(getDb(), wh.id, data.uid);
      const none = await findWorkHourById(getDb(), wh.id, data.uid);
      expect(none).toBeNull();
    });
  });

  describe('salaries', () => {
    it('listSalaries 返回所有工资记录', async () => {
      const list = await listSalaries(getDb(), data.uid);
      expect(list).toHaveLength(36);
    });

    it('createSalary + deleteSalary', async () => {
      const r = await createSalary(getDb(), {
        employeeId: data.employeeIds[0], amount: 5000, month: '2025-04', ownerId: data.uid,
      });
      expect(r[0].id).toBeGreaterThan(0);
      await deleteSalary(getDb(), r[0].id, data.uid);
      const list = await listSalaries(getDb(), data.uid);
      expect(list.find((s) => s.id === r[0].id)).toBeUndefined();
    });
  });
});