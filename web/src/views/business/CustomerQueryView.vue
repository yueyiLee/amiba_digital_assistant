<script setup lang="ts">
import { ref, reactive, computed } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { useDataStore } from '@/stores/data';
import { customerApi } from '@/api/modules';
import { exportData } from '@/utils/export';
import PageContainer from '@/components/PageContainer.vue';

const data = useDataStore();
const filters = reactive({ name: '', type: '' });
const editVisible = ref(false);
const editForm = reactive({ id: 0, name: '', type: '', contact: '', address: '', notes: '' });
const types = ['企业客户', '个人客户', '渠道商', '供应商'];

const list = computed(() => {
  let rows = data.customers.slice();
  if (filters.name) rows = rows.filter((c: any) => (c.name || '').includes(filters.name));
  if (filters.type) rows = rows.filter((c: any) => c.type === filters.type);
  return rows;
});

function openEdit(row: any) {
  Object.assign(editForm, { id: row.id, name: row.name, type: row.type, contact: row.contact, address: row.address, notes: row.notes });
  editVisible.value = true;
}
async function saveEdit() {
  try {
    await customerApi.update(editForm.id, { name: editForm.name, type: editForm.type, contact: editForm.contact, address: editForm.address, notes: editForm.notes });
    ElMessage.success('客户已更新');
    editVisible.value = false;
    await data.refresh();
  } catch (e: any) {
    ElMessage.error('更新失败：' + e.message);
  }
}
async function del(id: number) {
  try {
    await ElMessageBox.confirm('确认删除该客户？', '提示', { type: 'warning' });
  } catch {
    return;
  }
  try {
    await customerApi.remove(id);
    ElMessage.success('已删除');
    await data.refresh();
  } catch (e: any) {
    ElMessage.error('删除失败：' + e.message);
  }
}
function doExport() {
  exportData(list.value, 'csv', '客户列表', [
    { key: 'name', label: '名称' }, { key: 'type', label: '类型' },
    { key: 'contact', label: '联系人' }, { key: 'address', label: '地址' },
  ]);
}
</script>

<template>
  <PageContainer title="客户管理" subtitle="客户列表、编辑与导出">
    <template #actions>
      <el-button type="primary" @click="doExport">导出 CSV</el-button>
    </template>
    <el-card shadow="hover">
      <div class="flex gap-3 mb-3">
        <el-input v-model="filters.name" placeholder="搜索客户名" clearable class="w-56" />
        <el-select v-model="filters.type" placeholder="类型" clearable class="w-40">
          <el-option v-for="t in types" :key="t" :label="t" :value="t" />
        </el-select>
      </div>
      <el-table :data="list" stripe border>
        <el-table-column prop="name" label="名称" min-width="180" />
        <el-table-column prop="type" label="类型" width="120" />
        <el-table-column prop="contact" label="联系人" width="120" />
        <el-table-column prop="address" label="地址" min-width="160" />
        <el-table-column label="操作" width="140" fixed="right">
          <template #default="{ row }">
            <el-button size="small" text type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button size="small" text type="danger" @click="del(row.id)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog v-model="editVisible" title="编辑客户" width="460px">
      <el-form label-position="top">
        <el-form-item label="名称"><el-input v-model="editForm.name" /></el-form-item>
        <el-form-item label="类型">
          <el-select v-model="editForm.type" class="w-full">
            <el-option v-for="t in types" :key="t" :label="t" :value="t" />
          </el-select>
        </el-form-item>
        <el-form-item label="联系人"><el-input v-model="editForm.contact" /></el-form-item>
        <el-form-item label="地址"><el-input v-model="editForm.address" /></el-form-item>
        <el-form-item label="备注"><el-input v-model="editForm.notes" type="textarea" :rows="2" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editVisible = false">取消</el-button>
        <el-button type="primary" @click="saveEdit">保存</el-button>
      </template>
    </el-dialog>
  </PageContainer>
</template>
