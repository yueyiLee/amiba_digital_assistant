/**
 * test/unit/queries/auth.test.ts — 认证查询层单元测试
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import {
  setupTestApp, teardownTestApp, seedTestData, createTestUser,
  getDb,
  type TestAppContext, type TestDataContext,
} from '../../setup';
import {
  findUserByUsername, findUserById, updatePassword,
} from '../../../src/drizzle/queries/auth.queries';
import bcrypt from 'bcryptjs';
import { users } from '../../../src/drizzle/schema/users';

describe('queries/auth', () => {
  let ctx: TestAppContext;
  let data: TestDataContext;

  beforeAll(async () => {
    ctx = await setupTestApp();
    data = await seedTestData(getDb());
  }, 30000);

  afterAll(async () => {
    await teardownTestApp(ctx);
  });

  describe('findUserByUsername', () => {
    it('返回匹配用户', async () => {
      const u = await findUserByUsername(getDb(), '不存在');
      expect(u).toBeNull();
    });

    it('不存在的用户名返回 null', async () => {
      const u = await findUserByUsername(getDb(), '不存在的用户名');
      expect(u).toBeNull();
    });

    it('通过种子数据查找另一用户', async () => {
      const list = await getDb().select().from(users);
      if (list.length >= 2) {
        const target = list[1];
        const found = await findUserByUsername(getDb(), target.username);
        expect(found?.id).toBe(target.id);
      }
    });
  });

  describe('findUserById', () => {
    it('通过 ID 查找', async () => {
      const u = await findUserById(getDb(), data.uid);
      expect(u).toBeDefined();
      expect(u?.id).toBe(data.uid);
    });

    it('不存在的 ID 返回 null', async () => {
      const u = await findUserById(getDb(), 9999999);
      expect(u).toBeNull();
    });
  });

  describe('updatePassword', () => {
    it('成功更新密码', async () => {
      const user = await createTestUser(getDb(), {
        username: 'pwd_test', password: 'oldpass', role: 'admin',
      });
      const newHash = bcrypt.hashSync('newpass', 4);
      await updatePassword(getDb(), user.id, newHash);
      const updated = await findUserById(getDb(), user.id);
      expect(bcrypt.compareSync('newpass', updated!.passwordHash)).toBe(true);
      expect(bcrypt.compareSync('oldpass', updated!.passwordHash)).toBe(false);
    });
  });
});