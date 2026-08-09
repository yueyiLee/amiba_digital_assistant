/**
 * test/integration/workhours-salaries.test.ts — 工时/工资 API 集成测试
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { bootstrapIntegrationTest, type TestCtx } from '../helpers/integration';
import { teardownTestApp, type TestAppContext } from '../setup';

describe('API /api/workhours + /api/salaries', () => {
  let ctx: TestAppContext;
  let test: TestCtx;

  beforeAll(async () => {
    ({ ctx, test } = await bootstrapIntegrationTest());
  }, 30000);

  afterAll(async () => {
    await teardownTestApp(ctx);
  });

  describe('workhours', () => {
    it('GET / 返回工时列表', async () => {
      const res = await test.request.get('/api/workhours')
        .set('Authorization', `Bearer ${test.token}`);
      expect(res.status).toBe(200);
      expect(res.body.length).toBe(36);
    });

    it('GET /?month= 按月份过滤', async () => {
      const res = await test.request.get(`/api/workhours?month=${test.data.months[0]}`)
        .set('Authorization', `Bearer ${test.token}`);
      expect(res.status).toBe(200);
      expect(res.body.length).toBe(12);
    });

    it('POST / upsert 插入', async () => {
      const res = await test.request.post('/api/workhours')
        .set('Authorization', `Bearer ${test.token}`)
        .send({ employee_id: test.data.employeeIds[0], hours: 100, month: '2025-01' });
      expect(res.status).toBe(200);
    });

    it('POST / upsert 更新已有', async () => {
      await test.request.post('/api/workhours')
        .set('Authorization', `Bearer ${test.token}`)
        .send({ employee_id: test.data.employeeIds[0], hours: 200, month: '2025-02' });
      const res = await test.request.get('/api/workhours?month=2025-02')
        .set('Authorization', `Bearer ${test.token}`);
      const found = res.body.find((wh: any) => wh.employeeId === test.data.employeeIds[0]);
      expect(found.hours).toBe(200);
    });

    it('POST / 缺少字段返回 400', async () => {
      const res = await test.request.post('/api/workhours')
        .set('Authorization', `Bearer ${test.token}`)
        .send({ employee_id: test.data.employeeIds[0] });
      expect(res.status).toBe(400);
    });

    it('POST / 负数工时返回 400', async () => {
      const res = await test.request.post('/api/workhours')
        .set('Authorization', `Bearer ${test.token}`)
        .send({ employee_id: test.data.employeeIds[0], hours: -1, month: '2025-03' });
      expect(res.status).toBe(400);
    });

    it('POST / 员工不存在返回 404', async () => {
      const res = await test.request.post('/api/workhours')
        .set('Authorization', `Bearer ${test.token}`)
        .send({ employee_id: 9999999, hours: 10, month: '2025-04' });
      expect(res.status).toBe(404);
    });

    it('DELETE /:id 删除', async () => {
      const r = await test.request.post('/api/workhours')
        .set('Authorization', `Bearer ${test.token}`)
        .send({ employee_id: test.data.employeeIds[0], hours: 1, month: '2025-05' });
      const list = await test.request.get('/api/workhours?month=2025-05')
        .set('Authorization', `Bearer ${test.token}`);
      const rec = list.body[0];
      const res = await test.request.delete(`/api/workhours/${rec.id}`)
        .set('Authorization', `Bearer ${test.token}`);
      expect(res.status).toBe(200);
    });
  });

  describe('salaries', () => {
    it('GET / 返回工资列表', async () => {
      const res = await test.request.get('/api/salaries')
        .set('Authorization', `Bearer ${test.token}`);
      expect(res.status).toBe(200);
      expect(res.body.length).toBe(36);
    });

    it('POST / 创建工资', async () => {
      const res = await test.request.post('/api/salaries')
        .set('Authorization', `Bearer ${test.token}`)
        .send({ employee_id: test.data.employeeIds[0], amount: 5000, month: '2025-06' });
      expect(res.status).toBe(200);
    });

    it('POST / 员工不存在返回 404', async () => {
      const res = await test.request.post('/api/salaries')
        .set('Authorization', `Bearer ${test.token}`)
        .send({ employee_id: 9999999, amount: 5000, month: '2025-07' });
      expect(res.status).toBe(404);
    });

    it('DELETE /:id 删除', async () => {
      const r = await test.request.post('/api/salaries')
        .set('Authorization', `Bearer ${test.token}`)
        .send({ employee_id: test.data.employeeIds[0], amount: 1, month: '2025-08' });
      const list = await test.request.get('/api/salaries')
        .set('Authorization', `Bearer ${test.token}`);
      const sal = list.body.find((s: any) => s.month === '2025-08')!;
      const res = await test.request.delete(`/api/salaries/${sal.id}`)
        .set('Authorization', `Bearer ${test.token}`);
      expect(res.status).toBe(200);
    });
  });

  describe('跨用户隔离', () => {
    it('otherUid 无法为主用户员工 upsert 工时（404）', async () => {
      const res = await test.request.post('/api/workhours')
        .set('Authorization', `Bearer ${test.otherToken}`)
        .send({ employee_id: test.data.employeeIds[0], hours: 100, month: '2025-09' });
      expect(res.status).toBe(404);
    });

    it('otherUid 无法为主用户员工创建工资（404）', async () => {
      const res = await test.request.post('/api/salaries')
        .set('Authorization', `Bearer ${test.otherToken}`)
        .send({ employee_id: test.data.employeeIds[0], amount: 5000, month: '2025-09' });
      expect(res.status).toBe(404);
    });
  });
});