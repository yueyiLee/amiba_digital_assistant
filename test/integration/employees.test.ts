/**
 * test/integration/employees.test.ts — 员工 API 集成测试
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { bootstrapIntegrationTest, type TestCtx } from '../helpers/integration';
import { teardownTestApp, type TestAppContext } from '../setup';

describe('API /api/employees + status-history', () => {
  let ctx: TestAppContext;
  let test: TestCtx;

  beforeAll(async () => {
    ({ ctx, test } = await bootstrapIntegrationTest());
  }, 30000);

  afterAll(async () => {
    await teardownTestApp(ctx);
  });

  describe('employees', () => {
    it('GET / 返回员工列表', async () => {
      const res = await test.request.get('/api/employees')
        .set('Authorization', `Bearer ${test.token}`);
      expect(res.status).toBe(200);
      expect(res.body.length).toBe(12);
    });

    it('POST / 创建员工（自动写入入职历史）', async () => {
      const res = await test.request.post('/api/employees')
        .set('Authorization', `Bearer ${test.token}`)
        .send({ name: 'API新员工', position: '缝纫工', hourly_rate: 30, join_date: '2026-08-01' });
      expect(res.status).toBe(200);
      expect(res.body.id).toBeGreaterThan(0);
      // 验证自动创建了入职历史
      const h = await test.request.get(`/api/employees/${res.body.id}/status-history`)
        .set('Authorization', `Bearer ${test.token}`);
      expect(h.body.length).toBe(1);
      expect(h.body[0].changeType).toBe('入职');
    });

    it('POST / 缺少姓名返回 400', async () => {
      const res = await test.request.post('/api/employees')
        .set('Authorization', `Bearer ${test.token}`)
        .send({ hourly_rate: 30 });
      expect(res.status).toBe(400);
    });

    it('POST / 时薪 <= 0 返回 400', async () => {
      const res = await test.request.post('/api/employees')
        .set('Authorization', `Bearer ${test.token}`)
        .send({ name: 'X', hourly_rate: 0 });
      expect(res.status).toBe(400);
    });

    it('PUT /:id 修改员工', async () => {
      const res = await test.request.put(`/api/employees/${test.data.employeeIds[0]}`)
        .set('Authorization', `Bearer ${test.token}`)
        .send({ position: '设计师', hourly_rate: 60 });
      expect(res.status).toBe(200);
    });

    it('PUT /:id 不存在返回 404', async () => {
      const res = await test.request.put('/api/employees/9999999')
        .set('Authorization', `Bearer ${test.token}`)
        .send({ name: 'x' });
      expect(res.status).toBe(404);
    });

    it('PATCH /:id/status 标记离职', async () => {
      const r = await test.request.post('/api/employees')
        .set('Authorization', `Bearer ${test.token}`)
        .send({ name: '离职员工', hourly_rate: 30, join_date: '2026-01-01' });
      const res = await test.request.patch(`/api/employees/${r.body.id}/status`)
        .set('Authorization', `Bearer ${test.token}`)
        .send({ status: 'left', leave_date: '2026-08-15' });
      expect(res.status).toBe(200);
    });

    it('PATCH /:id/status 非法 status 返回 400', async () => {
      const res = await test.request.patch(`/api/employees/${test.data.employeeIds[0]}/status`)
        .set('Authorization', `Bearer ${test.token}`)
        .send({ status: 'unknown' });
      expect(res.status).toBe(400);
    });

    it('DELETE /:id 删除', async () => {
      const r = await test.request.post('/api/employees')
        .set('Authorization', `Bearer ${test.token}`)
        .send({ name: '待删员工', hourly_rate: 30 });
      const res = await test.request.delete(`/api/employees/${r.body.id}`)
        .set('Authorization', `Bearer ${test.token}`);
      expect(res.status).toBe(200);
    });
  });

  describe('status-history', () => {
    it('GET /employees/:id/status-history 返回单员工历史', async () => {
      const res = await test.request.get(`/api/employees/${test.data.employeeIds[0]}/status-history`)
        .set('Authorization', `Bearer ${test.token}`);
      expect(res.status).toBe(200);
      expect(res.body.length).toBe(2);
    });

    it('GET /employee-status-history-all 返回全员工历史', async () => {
      const res = await test.request.get('/api/employee-status-history-all')
        .set('Authorization', `Bearer ${test.token}`);
      expect(res.status).toBe(200);
      expect(res.body.length).toBeGreaterThanOrEqual(24);
    });
  });

  describe('跨用户隔离', () => {
    it('otherUid 看不到主用户的员工（空列表）', async () => {
      const res = await test.request.get('/api/employees')
        .set('Authorization', `Bearer ${test.otherToken}`);
      expect(res.status).toBe(200);
      expect(res.body.length).toBe(0);
    });

    it('otherUid 无法修改主用户的员工（404）', async () => {
      const res = await test.request.put(`/api/employees/${test.data.employeeIds[0]}`)
        .set('Authorization', `Bearer ${test.otherToken}`)
        .send({ hourly_rate: 99 });
      expect(res.status).toBe(404);
    });

    it('otherUid 无法查看主用户的工时（空列表）', async () => {
      const res = await test.request.get('/api/workhours')
        .set('Authorization', `Bearer ${test.otherToken}`);
      expect(res.status).toBe(200);
      expect(res.body.length).toBe(0);
    });

    it('otherUid 无法查看主用户的工资（空列表）', async () => {
      const res = await test.request.get('/api/salaries')
        .set('Authorization', `Bearer ${test.otherToken}`);
      expect(res.status).toBe(200);
      expect(res.body.length).toBe(0);
    });
  });
});