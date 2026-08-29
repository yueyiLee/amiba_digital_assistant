<script setup lang="ts">
import { ref, reactive, computed } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { useDataStore } from '@/stores/data';
import { useCurrencyStore } from '@/stores/currency';
import { employeeApi } from '@/api/modules';
import { exportData } from '@/utils/export';
import PageContainer from '@/components/PageContainer.vue';

const data = useDataStore();
const currency = useCurrencyStore();
const filters = reactive({ name: '', status: '' as '' | 'active' | 'left' });
const editVisible = ref(false);
const isNew = ref(true);
const form = reactive({ id: 0, name: '', position: '', hourly_rate: '', join_date: '', status: 'active', leave_date: '' });

const list = computed(() => {
  let rows = data.employees.slice();
  if (filters.name) rows = rows.filter((e: any) => (e.name || '').includes(filters.name));
  if (filters.status) rows = rows.filter((e: any) => (e.status || 'active') === filters.status);
  return rows;
});

function openNew() {
  isNew.value = true;
  Object.assign(form, { id: 0, name: '', position: '', hourly_rate: '', join_date: new Date().toISOString().slice(0, 10), status: 'active', leave_date: '' });
  editVisible.value = true;
}
function openEdit(row: any) {
  isNew.value = false;
  Object.assign(form, { id: row.id, name: row.name, position: row.position, hourly_rate: String(row.hourly_rate ?? ''), join_date: row.join_date || '', status: row.status || 'active', leave_date: row.leave_date || '' });
  editVisible.value = true;
}
async function save() {
  if (!form.name) return ElMessage.error('姓名必填');
  if (!form.hourly_rate || Number(form.hourly_rate) <= 0) return ElMessage.error('时薪必须大于 0');
  try {
    if (isNew.value) await employeeApi.create({ name: form.name, position: form.position, hourly_rate: Number(form.hourly_rate), join_date: form.join_date, status: form.status });
    else await employeeApi.update(form.id, { name: form.name, position: form.position, hourly_rate: Number(form.hourly_rate), join_date: form.join_date });
    ElMessage.success('已保存');
    editVisible.value = false;
    await data.refresh();
  } catch (e: any) {
    ElMessage.error('保存失败：' + e.message);
  }
}
async function leave(row: any) {
  try {
    const { value } = await ElMessageBox.prompt('请输入离职日期', '办理离职', { inputValue: new Date().toISOString().slice(0, 10) });
    await employeeApi.setStatus(row.id, { status: 'left', leave_date: value });
    ElMessage.success('已办理离职');
    await data.refresh();
  } catch (e: any) {
    if (e !== 'cancel') ElMessage.error('操作失败：' + e.message);
  }
}
async function reinstate(row: any) {
  try {
    await ElMessageBox.confirm('确认复职该员工？', '提示', { type: 'info' });
    await employeeApi.setStatus(row.id, { status: 'active' });
    ElMessage.success('已复职');
    await data.refresh();
  } catch (e: any) {
    if (e !== 'cancel') ElMessage.error('操作失败：' + e.message);
  }
}
async function del(id: number) {
  try {
    await ElMessageBox.confirm('确认删除该员工？', '提示', { type: 'warning' });
  } catch {
    return;
  }
  try {
    await employeeApi.remove(id);
    ElMessage.success('已删除');
    await data.refresh();
  } catch (e: any) {
    ElMessage.error('删除失败：' + e.message);
  }
}
function doExport() {
  exportData(list.value, 'csv', '员工列表', [
    { key: 'name', label: '姓名' }, { key: 'position', label: '岗位' },
    { key: 'hourly_rate', label: '时薪' }, { key: 'join_date', label: '入职' }, { key: 'status', label: '状态' },
  ]);
}
</script>

<template>
  <PageContainer title="员工花名册" subtitle="员工信息与在职状态">
    <template #actions>
      <el-button type="primary" @click="doExport">导出 CSV</el-button>
      <el-button type="primary" @click="openNew">新增员工</el-button>
    </template>
    <el-card shadow="hover">
      <div class="flex gap-3 mb-3">
        <el-input v-model="filters.name" placeholder="搜索姓名" clearable class="w-48" />
        <el-select v-model="filters.status" placeholder="状态" clearable class="w-32">
          <el-option label="在职" value="active" />
          <el-option label="离职" value="left" />
        </el-select>
      </div>
      <el-table :data="list" stripe border>
        <el-table-column prop="name" label="姓名" min-width="100" />
        <el-table-column prop="position" label="岗位" min-width="120" />
        <el-table-column label="时薪" width="120">
          <template #default="{ row }">{{ currency.fmtRate(row.hourly_rate || 0) }}</template>
        </el-table-column>
        <el-table-column prop="join_date" label="入职日期" width="120" />
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag size="small" :type="(row.status || 'active') === 'left' ? 'info' : 'success'">
              {{ (row.status || 'active') === 'left' ? '离职' : '在职' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <el-button size="small" text type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button v-if="(row.status || 'active') !== 'left'" size="small" text type="warning" @click="leave(row)">离职</el-button>
            <el-button v-else size="small" text type="success" @click="reinstate(row)">复职</el-button>
            <el-button size="small" text type="danger" @click="del(row.id)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog v-model="editVisible" :title="isNew ? '新增员工' : '编辑员工'" width="440px">
      <el-form label-position="top">
        <el-form-item label="姓名" required><el-input v-model="form.name" /></el-form-item>
        <el-form-item label="岗位"><el-input v-model="form.position" /></el-form-item>
        <el-form-item label="时薪" required><el-input v-model="form.hourly_rate" type="number" step="0.01" /></el-form-item>
        <el-form-item label="入职日期"><el-date-picker v-model="form.join_date" type="date" value-format="YYYY-MM-DD" class="w-full" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editVisible = false">取消</el-button>
        <el-button type="primary" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </PageContainer>
</template>
