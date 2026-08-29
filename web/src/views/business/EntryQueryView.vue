<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue';
import { ElMessage } from 'element-plus';
import { useDataStore } from '@/stores/data';
import { useCurrencyStore } from '@/stores/currency';
import { transactionApi, expenseTypeApi } from '@/api/modules';
import { exportData } from '@/utils/export';
import PageContainer from '@/components/PageContainer.vue';

const data = useDataStore();
const currency = useCurrencyStore();

const filters = reactive({
  dir: '' as '' | 'income' | 'expense',
  type: [] as string[],
  category: [] as string[],
  dateStart: '',
  dateEnd: '',
  customer: '',
  product: '',
  amtMin: '',
  amtMax: '',
});
const expenseTypes = ref<any[]>([]);
const miscItems = ref<any[]>([]);
const page = ref(1);
const pageSize = 15;

async function loadMeta() {
  expenseTypes.value = await expenseTypeApi.list();
  const r = await fetch('/api/expense-items?kind=misc', { headers: { Authorization: 'Bearer ' + localStorage.getItem('amoeba_token') } });
  miscItems.value = r.ok ? await r.json() : [];
}

const typeChips = computed(() =>
  expenseTypes.value.filter((t) => !filters.dir || t.direction === filters.dir),
);

const list = computed(() => {
  let rows = data.transactions.slice();
  if (filters.dir === 'income') rows = rows.filter((t) => t.amount > 0);
  else if (filters.dir === 'expense') rows = rows.filter((t) => t.amount < 0);
  if (filters.type.length) rows = rows.filter((t) => filters.type.includes(t.type));
  if (filters.category.length) rows = rows.filter((t) => filters.category.includes(t.category));
  if (filters.dateStart) rows = rows.filter((t) => t.date >= filters.dateStart);
  if (filters.dateEnd) rows = rows.filter((t) => t.date <= filters.dateEnd);
  const cust = filters.customer.trim().toLowerCase();
  if (cust) rows = rows.filter((t) => (t.customer_name || '').toLowerCase().includes(cust));
  const prod = filters.product.trim().toLowerCase();
  if (prod) rows = rows.filter((t) => (t.product_name || '').toLowerCase().includes(prod));
  const am = parseFloat(filters.amtMin), ax = parseFloat(filters.amtMax);
  if (!isNaN(am)) rows = rows.filter((t) => Math.abs(t.amount) >= am);
  if (!isNaN(ax)) rows = rows.filter((t) => Math.abs(t.amount) <= ax);
  rows.sort((a: any, b: any) => b.id - a.id);
  return rows;
});

const paged = computed(() => {
  const total = list.value.length;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (page.value > pages) page.value = pages;
  return list.value.slice((page.value - 1) * pageSize, page.value * pageSize);
});
const totalPages = computed(() => Math.max(1, Math.ceil(list.value.length / pageSize)));

function resetFilters() {
  Object.assign(filters, { dir: '', type: [], category: [], dateStart: '', dateEnd: '', customer: '', product: '', amtMin: '', amtMax: '' });
  page.value = 1;
}

function onDirChange() {
  filters.category = [];
}

async function refreshFromServer() {
  try {
    await data.refresh();
    ElMessage.success('已刷新');
  } catch (e: any) {
    ElMessage.error(e.message);
  }
}

function doExport() {
  const columns = [
    { key: 'date', label: '日期' },
    { key: 'type', label: '类型' },
    { key: 'unit', label: '单元' },
    { key: 'customer_name', label: '客户' },
    { key: 'product_name', label: '商品' },
    { key: 'category', label: '类别' },
    { key: 'amount', label: '金额' },
    { key: 'note', label: '备注' },
  ];
  const fmt = (data.settings as any)?.export_format === 'xlsx' ? 'csv' : 'csv';
  exportData(list.value.map((r) => ({ ...r, amount: currency.fmtNum(r.amount) })), fmt as any, '收支记录', columns);
}

onMounted(loadMeta);
</script>

<template>
  <PageContainer title="收支查询" subtitle="多条件筛选、分页与导出">
    <template #actions>
      <el-button @click="refreshFromServer">刷新</el-button>
      <el-button type="primary" @click="doExport">导出 CSV</el-button>
    </template>

    <el-card shadow="hover">
      <div class="flex flex-wrap items-center gap-3">
        <el-select v-model="filters.dir" placeholder="方向" clearable class="w-28" @change="onDirChange">
          <el-option label="收入" value="income" />
          <el-option label="支出" value="expense" />
        </el-select>
        <el-select v-model="filters.type" multiple collapse-tags placeholder="类型" class="min-w-48">
          <el-option v-for="t in typeChips" :key="t.name" :label="t.name" :value="t.name" />
        </el-select>
        <el-select v-model="filters.category" multiple collapse-tags placeholder="杂费类别" class="min-w-40" :disabled="filters.dir === 'income'">
          <el-option v-for="i in miscItems" :key="i.id" :label="i.name" :value="i.name" />
        </el-select>
        <el-date-picker v-model="filters.dateStart" type="date" value-format="YYYY-MM-DD" placeholder="起始" class="w-40" />
        <el-date-picker v-model="filters.dateEnd" type="date" value-format="YYYY-MM-DD" placeholder="结束" class="w-40" />
        <el-input v-model="filters.customer" placeholder="客户名" clearable class="w-32" />
        <el-input v-model="filters.product" placeholder="商品名" clearable class="w-32" />
        <el-input v-model="filters.amtMin" placeholder="最小额" type="number" class="w-28" />
        <el-input v-model="filters.amtMax" placeholder="最大额" type="number" class="w-28" />
        <el-button @click="resetFilters">重置</el-button>
      </div>
    </el-card>

    <el-card shadow="hover" class="mt-4" :body-style="{ padding: '0' }">
      <div class="flex items-center justify-between px-4 py-2 border-b text-sm text-ink-sub">
        <span>共 {{ list.length }} 条</span>
        <span>第 {{ page }} / {{ totalPages }} 页</span>
      </div>
      <div class="divide-y">
        <div v-for="t in paged" :key="t.id" class="flex items-center gap-3 px-4 py-3 hover:bg-bg">
          <div class="flex-1 min-w-0">
            <div class="text-sm font-medium">
              {{ t.type }}<span class="text-xs text-ink-sub ml-1">{{ t.unit }}</span>
              <span v-if="t.category" class="text-xs text-primary ml-1">· {{ t.category }}</span>
            </div>
            <div class="text-xs text-ink-sub mt-0.5 truncate">
              {{ t.date }}<template v-if="t.customer_name"> · {{ t.customer_name }}</template><template v-if="t.product_name"> · {{ t.product_name }}</template>
              <template v-if="t.note"> · {{ t.note }}</template>
            </div>
            <div v-if="t.contract_display_name" class="text-xs text-primary mt-0.5">📑 {{ t.contract_display_name }}</div>
          </div>
          <div class="text-right font-semibold" :class="t.amount > 0 ? 'text-success' : 'text-danger'">
            {{ t.amount > 0 ? '+' : '−' }}{{ currency.fmtNum(Math.abs(t.amount)) }}
          </div>
        </div>
        <div v-if="!paged.length" class="p-8 text-center text-ink-sub">暂无匹配记录</div>
      </div>
      <div class="flex items-center justify-center gap-3 py-3">
        <el-button size="small" :disabled="page <= 1" @click="page--">上一页</el-button>
        <el-button size="small" :disabled="page >= totalPages" @click="page++">下一页</el-button>
      </div>
    </el-card>
  </PageContainer>
</template>
