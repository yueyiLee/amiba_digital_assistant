<script setup lang="ts">
import { ref, reactive, computed } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { useDataStore } from '@/stores/data';
import { useCurrencyStore } from '@/stores/currency';
import { serviceApi } from '@/api/modules';
import { exportData } from '@/utils/export';
import PageContainer from '@/components/PageContainer.vue';

const data = useDataStore();
const currency = useCurrencyStore();
const filters = reactive({ name: '' });
const editVisible = ref(false);
const isNew = ref(true);
const form = reactive({ id: 0, name: '', reference_cost: '', note: '' });

const list = computed(() => {
  let rows = data.services.slice();
  if (filters.name) rows = rows.filter((s: any) => (s.name || '').includes(filters.name));
  return rows;
});

function openNew() {
  isNew.value = true;
  Object.assign(form, { id: 0, name: '', reference_cost: '', note: '' });
  editVisible.value = true;
}
function openEdit(row: any) {
  isNew.value = false;
  Object.assign(form, { id: row.id, name: row.name, reference_cost: String(row.reference_cost ?? ''), note: row.note || '' });
  editVisible.value = true;
}
async function save() {
  if (!form.name) return ElMessage.error('服务名称必填');
  try {
    if (isNew.value) await serviceApi.create({ name: form.name, reference_cost: form.reference_cost ? Number(form.reference_cost) : 0, note: form.note });
    else await serviceApi.update(form.id, { name: form.name, reference_cost: form.reference_cost ? Number(form.reference_cost) : 0, note: form.note });
    ElMessage.success('已保存');
    editVisible.value = false;
    await data.refresh();
  } catch (e: any) {
    ElMessage.error('保存失败：' + e.message);
  }
}
async function del(id: number) {
  try {
    await ElMessageBox.confirm('确认删除该服务？', '提示', { type: 'warning' });
  } catch {
    return;
  }
  try {
    await serviceApi.remove(id);
    ElMessage.success('已删除');
    await data.refresh();
  } catch (e: any) {
    ElMessage.error('删除失败：' + e.message);
  }
}
function doExport() {
  exportData(list.value, 'csv', '服务列表', [
    { key: 'name', label: '名称' }, { key: 'reference_cost', label: '参考成本' }, { key: 'note', label: '备注' },
  ]);
}
</script>

<template>
  <PageContainer title="服务管理" subtitle="维护服务费项目与服务列表">
    <template #actions>
      <el-button type="primary" @click="doExport">导出 CSV</el-button>
      <el-button type="primary" :icon="'Plus'" @click="openNew">新增服务</el-button>
    </template>
    <el-card shadow="hover">
      <el-input v-model="filters.name" placeholder="搜索服务名" clearable class="w-56 mb-3" />
      <el-table :data="list" stripe border>
        <el-table-column prop="name" label="名称" min-width="180" />
        <el-table-column label="参考成本" width="140">
          <template #default="{ row }">{{ currency.fmtNum(row.reference_cost || 0) }}</template>
        </el-table-column>
        <el-table-column prop="note" label="备注" min-width="160" />
        <el-table-column label="操作" width="140" fixed="right">
          <template #default="{ row }">
            <el-button size="small" text type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button size="small" text type="danger" @click="del(row.id)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog v-model="editVisible" :title="isNew ? '新增服务' : '编辑服务'" width="440px">
      <el-form label-position="top">
        <el-form-item label="名称" required><el-input v-model="form.name" /></el-form-item>
        <el-form-item label="参考成本"><el-input v-model="form.reference_cost" type="number" step="0.01" /></el-form-item>
        <el-form-item label="备注"><el-input v-model="form.note" type="textarea" :rows="2" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editVisible = false">取消</el-button>
        <el-button type="primary" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </PageContainer>
</template>
