<script setup lang="ts">
import { ref, reactive, computed } from 'vue';
import { ElMessage } from 'element-plus';
import { useDataStore } from '@/stores/data';
import { useCurrencyStore } from '@/stores/currency';
import { inventoryApi } from '@/api/modules';
import { exportData } from '@/utils/export';
import PageContainer from '@/components/PageContainer.vue';

const data = useDataStore();
const currency = useCurrencyStore();
const filters = reactive({ name: '', zeroOnly: false });
const editVisible = ref(false);
const form = reactive({ id: 0, product_id: null as number | null, quantity: null as number | null, avg_price: '' });

const list = computed(() => {
  let rows = data.inventory.slice();
  if (filters.name) rows = rows.filter((i: any) => (i.product_name || '').includes(filters.name));
  if (filters.zeroOnly) rows = rows.filter((i: any) => (i.quantity || 0) <= 0);
  return rows;
});
const totalValue = computed(() =>
  list.value.reduce((s: number, i: any) => s + (i.quantity || 0) * (i.avg_price || 0), 0),
);

function openEdit(row: any) {
  Object.assign(form, { id: row.id, product_id: row.product_id, quantity: row.quantity, avg_price: String(row.avg_price ?? '') });
  editVisible.value = true;
}
async function save() {
  try {
    await inventoryApi.update(form.id, { quantity: Number(form.quantity) || 0, avg_price: form.avg_price ? Number(form.avg_price) : 0 });
    ElMessage.success('库存已更新');
    editVisible.value = false;
    await data.refresh();
  } catch (e: any) {
    ElMessage.error('更新失败：' + e.message);
  }
}
function doExport() {
  const rows = list.value.map((i: any) => ({
    product_name: i.product_name, quantity: i.quantity, avg_price: i.avg_price,
    value: currency.fmtNum((i.quantity || 0) * (i.avg_price || 0)),
  }));
  exportData(rows, 'csv', '库存列表', [
    { key: 'product_name', label: '商品' }, { key: 'quantity', label: '数量' },
    { key: 'avg_price', label: '平均单价' }, { key: 'value', label: '价值' },
  ]);
}
</script>

<template>
  <PageContainer title="库存管理" subtitle="实物库存与价值总览">
    <template #actions>
      <el-button type="primary" @click="doExport">导出 CSV</el-button>
    </template>
    <el-card shadow="hover">
      <div class="flex items-center justify-between mb-3">
        <div class="flex gap-3">
          <el-input v-model="filters.name" placeholder="搜索商品" clearable class="w-56" />
          <el-checkbox v-model="filters.zeroOnly">仅看零库存</el-checkbox>
        </div>
        <div class="text-sm">库存总价值：<b class="text-primary">{{ currency.fmtNum(totalValue) }}</b></div>
      </div>
      <el-table :data="list" stripe border>
        <el-table-column prop="product_name" label="商品" min-width="180" />
        <el-table-column label="库存数量" width="120">
          <template #default="{ row }">
            <span :class="(row.quantity || 0) <= 0 ? 'text-danger font-medium' : ''">{{ row.quantity }}</span>
          </template>
        </el-table-column>
        <el-table-column label="平均单价" width="140">
          <template #default="{ row }">{{ currency.fmtNum(row.avg_price || 0) }}</template>
        </el-table-column>
        <el-table-column label="库存价值" width="140">
          <template #default="{ row }">{{ currency.fmtNum((row.quantity || 0) * (row.avg_price || 0)) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="100" fixed="right">
          <template #default="{ row }">
            <el-button size="small" text type="primary" @click="openEdit(row)">编辑</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog v-model="editVisible" title="编辑库存" width="420px">
      <el-form label-position="top">
        <el-form-item label="商品"><el-input :model-value="data.productOptions.find(p => p.id === form.product_id)?.name" disabled /></el-form-item>
        <el-form-item label="库存数量"><el-input v-model.number="form.quantity" type="number" /></el-form-item>
        <el-form-item label="平均单价"><el-input v-model="form.avg_price" type="number" step="0.01" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editVisible = false">取消</el-button>
        <el-button type="primary" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </PageContainer>
</template>
