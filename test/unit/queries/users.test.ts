/**
 * test/unit/queries/users.test.ts — 用户查询层单元测试
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import {
  setupTestApp, teardownTestApp, seedTestData,
  getDb,
  type TestAppContext, type TestDataContext,
} from '../../setup';
import {
  listUsers, usernameExists, createUser, updateUser, resetPassword, deleteUser,
} from '../../../src/drizzle/queries/users.queries';
import bcrypt from 'bcryptjs';

describe('queries/users', () => {
  let ctx: TestAppContext;
  let data: TestDataContext;

  beforeAll(async () => {
    ctx = await setupTestApp();
    data = await seedTestData(getDb());
  }, 30000);

  afterAll(async () => {
    await teardownTestApp(ctx);
  });

  describe('listUsers', () => {
    it('返回所有用户（不含密码哈希）', async () => {
      const list = await listUsers(getDb());
      expect(list.length).toBeGreaterThanOrEqual(2);
      list.forEach((u) => {
        expect((u as any).passwordHash).toBeUndefined();
        expect(typeof u.username).toBe('string');
        expect(typeof u.role).toBe('string');
      });
    });
  });

  describe('usernameExists', () => {
    it('存在的用户返回 true', async () => {
      const list = await listUsers(getDb());
      const exists = await usernameExists(getDb(), list[0].username);
      expect(exists).toBe(true);
    });

    it('不存在的用户返回 false', async () => {
      const exists = await usernameExists(getDb(), '不存在的用户_xyz');
      expect(exists).toBe(false);
    });
  });

  describe('createUser', () => {
    it('创建用户并返回 ID', async () => {
      const r = await createUser(getDb(), {
        username: 'newuser_' + Date.now(),
        passwordHash: bcrypt.hashSync('pwd', 4),
        displayName: '新用户', companyName: '新公司', role: 'admin',
      });
      expect(r[0].id).toBeGreaterThan(0);
    });

    it('用户名重复会失败（unique 约束）', async () => {
      const list = await listUsers(getDb());
      const existing = list[0];
      await expect(
        createUser(getDb(), {
          username: existing.username,
          passwordHash: 'x',
          displayName: '重复',
          companyName: '重',
          role: 'admin',
        })
      ).rejects.toThrow();
    });
  });

  describe('updateUser', () => {
    it('更新 displayName 和 companyName', async () => {
      const r = await createUser(getDb(), {
        username: 'upd_' + Date.now(),
        passwordHash: 'x',
        displayName: '原',
        companyName: '原公司',
      });
      await updateUser(getDb(), r[0].id, { displayName: '新', companyName: '新公司' });
      const updated = await listUsers(getDb());
      const u = updated.find((x) => x.id === r[0].id)!;
      expect(u.displayName).toBe('新');
      expect(u.companyName).toBe('新公司');
    });

    it('空更新不报错', async () => {
      const r = await createUser(getDb(), {
        username: 'noop_' + Date.now(),
        passwordHash: 'x',
        displayName: 'a', companyName: 'b',
      });
      await expect(updateUser(getDb(), r[0].id, {})).resolves.toBeUndefined();
    });
  });

  describe('resetPassword', () => {
    it('重置密码', async () => {
      const r = await createUser(getDb(), {
        username: 'reset_' + Date.now(),
        passwordHash: bcrypt.hashSync('old', 4),
        displayName: 'a', companyName: 'b',
      });
      const newHash = bcrypt.hashSync('new', 4);
      await resetPassword(getDb(), r[0].id, newHash);
      const u = await listUsers(getDb());
      expect(u.find((x) => x.id === r[0].id)).toBeDefined();
    });
  });

  describe('deleteUser', () => {
    it('成功删除', async () => {
      const r = await createUser(getDb(), {
        username: 'del_' + Date.now(),
        passwordHash: 'x', displayName: 'a', companyName: 'b',
      });
      await deleteUser(getDb(), r[0].id);
      const list = await listUsers(getDb());
      expect(list.find((x) => x.id === r[0].id)).toBeUndefined();
    });
  });
});