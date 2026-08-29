<script setup lang="ts">
import { ref, reactive, computed } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { useDataStore } from '@/stores/data';
import { useCurrencyStore } from '@/stores/currency';
import { productApi } from '@/api/modules';
import { exportData } from '@/utils/export';
import PageContainer from '@/components/PageContainer.vue';

const data = useDataStore();
const currency = useCurrencyStore();
const filters = reactive({ name: '', spec: '' });
const editVisible = ref(false);
const editForm = reactive({ id: 0, name: '', spec: '', unit: '', cost_price: '', price: '' });

const list = computed(() => {
  let rows = data.products.slice();
  if (filters.name) rows = rows.filter((p: any) => (p.name || '').includes(filters.name));
  if (filters.spec) rows = rows.filter((p: any) => (p.spec || '').includes(filters.spec));
  return rows;
});

function openEdit(row: any) {
  Object.assign(editForm, { id: row.id, name: row.name, spec: row.spec, unit: row.unit, cost_price: String(row.cost_price ?? ''), price: String(row.price ?? '') });
  editVisible.value = true;
}
async function saveEdit() {
  try {
    await productApi.update(editForm.id, {
      name: editForm.name, spec: editForm.spec, unit: editForm.unit,
      cost_price: editForm.cost_price ? Number(editForm.cost_price) : undefined,
      price: editForm.price ? Number(editForm.price) : undefined,
    });
    ElMessage.success('商品已更新');
    editVisible.value = false;
    await data.refresh();
  } catch (e: any) {
    ElMessage.error('更新失败：' + e.message);
  }
}
async function del(id: number) {
  try {
    await ElMessageBox.confirm('确认删除该商品？', '提示', { type: 'warning' });
  } catch {
    return;
  }
  try {
    await productApi.remove(id);
    ElMessage.success('已删除');
    await data.refresh();
  } catch (e: any) {
    ElMessage.error('删除失败：' + e.message);
  }
}
function doExport() {
  exportData(list.value, 'csv', '商品列表', [
    { key: 'name', label: '名称' }, { key: 'spec', label: '规格' },
    { key: 'unit', label: '单位' }, { key: 'cost_price', label: '成本单价' }, { key: 'price', label: '销售单价' },
  ]);
}
</script>

<template>
  <PageContainer title="商品管理" subtitle="商品列表、编辑与导出">
    <template #actions><el-button type="primary" @click="doExport">导出 CSV</el-button></template>
    <el-card shadow="hover">
      <div class="flex gap-3 mb-3">
        <el-input v-model="filters.name" placeholder="搜索名称" clearable class="w-56" />
        <el-input v-model="filters.spec" placeholder="搜索规格" clearable class="w-56" />
      </div>
      <el-table :data="list" stripe border>
        <el-table-column prop="name" label="名称" min-width="160" />
        <el-table-column prop="spec" label="规格" min-width="160" />
        <el-table-column prop="unit" label="单位" width="80" />
        <el-table-column label="成本单价" width="120">
          <template #default="{ row }">{{ row.cost_price != null ? currency.fmtNum(row.cost_price) : '—' }}</template>
        </el-table-column>
        <el-table-column label="销售单价" width="120">
          <template #default="{ row }">{{ row.price != null ? currency.fmtNum(row.price) : '—' }}</template>
        </el-table-column>
        <el-table-column label="操作" width="140" fixed="right">
          <template #default="{ row }">
            <el-button size="small" text type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button size="small" text type="danger" @click="del(row.id)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog v-model="editVisible" title="编辑商品" width="460px">
      <el-form label-position="top">
        <el-form-item label="名称"><el-input v-model="editForm.name" /></el-form-item>
        <el-form-item label="规格"><el-input v-model="editForm.spec" /></el-form-item>
        <el-form-item label="单位"><el-input v-model="editForm.unit" /></el-form-item>
        <el-form-item label="成本单价"><el-input v-model="editForm.cost_price" type="number" step="0.01" /></el-form-item>
        <el-form-item label="销售单价"><el-input v-model="editForm.price" type="number" step="0.01" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editVisible = false">取消</el-button>
        <el-button type="primary" @click="saveEdit">保存</el-button>
      </template>
    </el-dialog>
  </PageContainer>
</template>
