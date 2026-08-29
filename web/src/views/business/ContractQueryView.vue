<script setup lang="ts">
import { ref, reactive, computed } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { useDataStore } from '@/stores/data';
import { useCurrencyStore } from '@/stores/currency';
import { contractApi } from '@/api/modules';
import { exportData } from '@/utils/export';
import PageContainer from '@/components/PageContainer.vue';

const data = useDataStore();
const currency = useCurrencyStore();
const filters = reactive({ name: '', dir: '' });
const list = computed(() => {
  let rows = data.contracts.slice();
  if (filters.dir) rows = rows.filter((c: any) => c.direction === filters.dir);
  if (filters.name) rows = rows.filter((c: any) => (c.display_name || '').includes(filters.name));
  return rows.sort((a: any, b: any) => b.id - a.id);
});

async function del(id: number) {
  try {
    await ElMessageBox.confirm('确认删除该合同？', '提示', { type: 'warning' });
  } catch {
    return;
  }
  try {
    await contractApi.remove(id);
    ElMessage.success('已删除');
    await data.refresh();
  } catch (e: any) {
    ElMessage.error('删除失败：' + e.message);
  }
}
function doExport() {
  exportData(list.value, 'csv', '合同列表', [
    { key: 'display_name', label: '合同' }, { key: 'direction', label: '类型' },
    { key: 'status', label: '状态' }, { key: 'amount', label: '金额' },
  ]);
}
</script>

<template>
  <PageContainer title="合同管理" subtitle="合同列表与金额">
    <template #actions><el-button type="primary" @click="doExport">导出 CSV</el-button></template>
    <el-card shadow="hover">
      <div class="flex gap-3 mb-3">
        <el-input v-model="filters.name" placeholder="搜索合同" clearable class="w-56" />
        <el-select v-model="filters.dir" placeholder="类型" clearable class="w-40">
          <el-option label="销售合同" value="sale" />
          <el-option label="采购合同" value="purchase" />
        </el-select>
      </div>
      <el-table :data="list" stripe border>
        <el-table-column label="合同" min-width="240">
          <template #default="{ row }">{{ row.display_name }}</template>
        </el-table-column>
        <el-table-column label="类型" width="110">
          <template #default="{ row }">
            <el-tag :type="row.direction === 'sale' ? 'success' : 'warning'" size="small">
              {{ row.direction === 'sale' ? '销售' : '采购' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag size="small" :type="row.status === 'active' ? 'primary' : row.status === 'done' ? 'info' : 'danger'">
              {{ row.status === 'active' ? '履行中' : row.status === 'done' ? '已完结' : '已暂停' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="金额" width="140" align="right">
          <template #default="{ row }">{{ currency.fmtNum(row.amount || 0) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="100" fixed="right">
          <template #default="{ row }">
            <el-button size="small" text type="danger" @click="del(row.id)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>
  </PageContainer>
</template>
