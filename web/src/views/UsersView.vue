<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { useDataStore } from '@/stores/data';
import { useAuthStore } from '@/stores/auth';
import { userApi } from '@/api/modules';
import PageContainer from '@/components/PageContainer.vue';

const data = useDataStore();
const auth = useAuthStore();
const editVisible = ref(false);
const isNew = ref(true);
const form = reactive({ id: 0, username: '', display_name: '', company_name: '', password: '', role: 'editor' });
const loading = ref(false);

function openNew() {
  isNew.value = true;
  Object.assign(form, { id: 0, username: '', display_name: '', company_name: '', password: '', role: 'editor' });
  editVisible.value = true;
}
function openEdit(row: any) {
  isNew.value = false;
  Object.assign(form, { id: row.id, username: row.username, display_name: row.display_name || '', company_name: row.company_name || '', password: '', role: row.role || 'editor' });
  editVisible.value = true;
}
async function save() {
  if (!form.username) return ElMessage.error('用户名必填');
  loading.value = true;
  try {
    if (isNew.value) {
      await userApi.create({ username: form.username, display_name: form.display_name, company_name: form.company_name, password: form.password || '123456', role: form.role });
    } else {
      const payload: any = { username: form.username, display_name: form.display_name, company_name: form.company_name, role: form.role };
      if (form.password) payload.password = form.password;
      await userApi.update(form.id, payload);
    }
    ElMessage.success('已保存');
    editVisible.value = false;
    await data.refresh();
  } catch (e: any) {
    ElMessage.error('保存失败：' + e.message);
  } finally {
    loading.value = false;
  }
}
async function del(id: number) {
  if (id === auth.user?.id) return ElMessage.warning('不能删除当前登录账号');
  try {
    await ElMessageBox.confirm('确认删除该账号？', '提示', { type: 'warning' });
  } catch {
    return;
  }
  try {
    await userApi.remove(id);
    ElMessage.success('已删除');
    await data.refresh();
  } catch (e: any) {
    ElMessage.error('删除失败：' + e.message);
  }
}
onMounted(async () => { if (!data.loaded) await data.refresh(); });
</script>

<template>
  <PageContainer title="账号管理" subtitle="系统账号维护（仅管理员可见）">
    <template #actions>
      <el-button type="primary" @click="openNew">新增账号</el-button>
    </template>
    <el-card shadow="hover">
      <el-table :data="data.users" stripe border>
        <el-table-column prop="username" label="用户名" width="140" />
        <el-table-column prop="display_name" label="显示名" width="140" />
        <el-table-column prop="company_name" label="公司名" min-width="160" />
        <el-table-column label="角色" width="100">
          <template #default="{ row }">
            <el-tag size="small" :type="row.role === 'admin' ? 'danger' : 'info'">{{ row.role === 'admin' ? '管理员' : '编辑' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="140" fixed="right">
          <template #default="{ row }">
            <el-button size="small" text type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button size="small" text type="danger" @click="del(row.id)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog v-model="editVisible" :title="isNew ? '新增账号' : '编辑账号'" width="440px">
      <el-form label-position="top">
        <el-form-item label="用户名" required><el-input v-model="form.username" :disabled="!isNew" /></el-form-item>
        <el-form-item label="显示名"><el-input v-model="form.display_name" /></el-form-item>
        <el-form-item label="公司名"><el-input v-model="form.company_name" /></el-form-item>
        <el-form-item label="角色">
          <el-select v-model="form.role" class="w-full">
            <el-option label="管理员" value="admin" />
            <el-option label="编辑" value="editor" />
          </el-select>
        </el-form-item>
        <el-form-item :label="isNew ? '初始密码（默认123456）' : '重置密码（留空不改）'">
          <el-input v-model="form.password" type="password" show-password :placeholder="isNew ? '123456' : '留空表示不修改'" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editVisible = false">取消</el-button>
        <el-button type="primary" :loading="loading" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </PageContainer>
</template>
