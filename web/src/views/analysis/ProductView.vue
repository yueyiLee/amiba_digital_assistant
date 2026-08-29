<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { analysisApi } from '@/api/modules';
import { useCurrencyStore } from '@/stores/currency';
import BaseChart from '@/components/BaseChart.vue';
import MetricCard from '@/components/MetricCard.vue';
import PageContainer from '@/components/PageContainer.vue';
import DateRangePicker from '@/components/DateRangePicker.vue';
import { Goods, DataLine } from '@element-plus/icons-vue';

const currency = useCurrencyStore();
const data = ref<any>(null);
const loading = ref(false);
const rangeRef = ref<any>(null);

function range() {
  return rangeRef.value || { startDate: '', endDate: '' };
}
async function load() { loading.value = true; try { data.value = await analysisApi.product(range()); } finally { loading.value = false; } }
const k = computed(() => data.value?.kpi || {});
const salesChart = computed(() => {
  const rows = data.value?.top || [];
  return { labels: rows.map((r: any) => r.name), datasets: [{ label: '销售额', data: rows.map((r: any) => currency.convert(r.sale || 0)), backgroundColor: '#1677FF' }] };
});
const gmChart = computed(() => {
  const rows = data.value?.top || [];
  return { labels: rows.map((r: any) => r.name), datasets: [{ label: '毛利率', data: rows.map((r: any) => (r.gm || 0) * 100), backgroundColor: '#52C41A' }] };
});
onMounted(load);
</script>

<template>
  <PageContainer title="商品分析">
    <template #actions>
      <DateRangePicker v-model="rangeRef" default-mode="month" @change="load" />
    </template>
    <div v-loading="loading">
      <div class="grid grid-cols-3 gap-4">
        <MetricCard label="商品种类" :value="k.product_count || 0" :icon="Goods" accent="#1677FF" />
        <MetricCard label="销售总额" :value="currency.fmtNum(k.total_sale || 0)" :icon="DataLine" accent="#13C2C2" />
        <MetricCard label="平均毛利率" :value="((k.avg_gm || 0) * 100).toFixed(1) + '%'" accent="#52C41A" />
      </div>
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
        <el-card shadow="hover"><template #header><span class="font-medium">销售额 Top8</span></template><BaseChart type="bar" :data="salesChart" :height="280" /></el-card>
        <el-card shadow="hover"><template #header><span class="font-medium">毛利率 Top8 (%)</span></template><BaseChart type="bar" :data="gmChart" :height="280" /></el-card>
      </div>
      <el-card class="mt-4" shadow="hover">
        <template #header><span class="font-medium">商品明细</span></template>
        <el-table :data="data?.products || []" stripe border>
          <el-table-column prop="name" label="商品" min-width="140" />
          <el-table-column label="销售额" width="140"><template #default="{ row }">{{ currency.fmtNum(row.sale || 0) }}</template></el-table-column>
          <el-table-column label="数量" width="110"><template #default="{ row }">{{ row.qty || 0 }}</template></el-table-column>
          <el-table-column label="毛利率" width="100"><template #default="{ row }">{{ ((row.gm || 0) * 100).toFixed(1) }}%</template></el-table-column>
          <el-table-column label="应收账款" width="140"><template #default="{ row }">{{ currency.fmtNum(row.receivable || 0) }}</template></el-table-column>
        </el-table>
      </el-card>
    </div>
  </PageContainer>
</template>
