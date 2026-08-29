<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { analysisApi } from '@/api/modules';
import { useCurrencyStore } from '@/stores/currency';
import BaseChart from '@/components/BaseChart.vue';
import MetricCard from '@/components/MetricCard.vue';
import PageContainer from '@/components/PageContainer.vue';
import DateRangePicker from '@/components/DateRangePicker.vue';
import { UserFilled, Wallet } from '@element-plus/icons-vue';

const currency = useCurrencyStore();
const loading = ref(false);
const data = ref<any>(null);
const rangeRef = ref<any>(null);

function range() {
  return rangeRef.value || { startDate: '', endDate: '' };
}
async function load() { loading.value = true; try { data.value = await analysisApi.customer(range()); } finally { loading.value = false; } }
const k = computed(() => data.value?.kpi || {});

const agingChart = computed(() => {
  const b = data.value?.aging?.buckets || { within30: 0, within60: 0, over60: 0 };
  return { labels: ['30天内', '31-60天', '60天以上'], datasets: [{ data: [b.within30, b.within60, b.over60], backgroundColor: ['#52C41A', '#FAAD14', '#FF4D4F'] }] };
});
const tierChart = computed(() => {
  const s = data.value?.tiers?.summary || { A: 0, B: 0, C: 0 };
  return { labels: ['A类', 'B类', 'C类'], datasets: [{ data: [s.A, s.B, s.C], backgroundColor: ['#1677FF', '#13C2C2', '#FAAD14'] }] };
});
onMounted(load);
</script>

<template>
  <PageContainer title="客户分析">
    <template #actions>
      <DateRangePicker v-model="rangeRef" default-mode="month" @change="load" />
    </template>
    <div v-loading="loading">
      <div class="grid grid-cols-3 gap-4">
        <MetricCard label="客户总数" :value="k.customer_count || 0" :icon="UserFilled" accent="#1677FF" />
        <MetricCard label="活跃客户" :value="k.active_count || 0" accent="#13C2C2" />
        <MetricCard label="总应收账款" :value="currency.fmtNum(k.total_receivable || 0)" :icon="Wallet" accent="#FAAD14" />
      </div>
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
        <el-card shadow="hover"><template #header><span class="font-medium">应收账龄分布</span></template><BaseChart type="doughnut" :data="agingChart" :height="260" /></el-card>
        <el-card shadow="hover"><template #header><span class="font-medium">客户分级（ABC）</span></template><BaseChart type="pie" :data="tierChart" :height="260" /></el-card>
      </div>
      <el-card class="mt-4" shadow="hover">
        <template #header><span class="font-medium">Top5 客户（按应收）</span></template>
        <el-table :data="data?.top5 || []" stripe border>
          <el-table-column prop="customer_name" label="客户" min-width="140" />
          <el-table-column label="销售" width="140"><template #default="{ row }">{{ currency.fmtNum(row.sale || 0) }}</template></el-table-column>
          <el-table-column label="现金" width="140"><template #default="{ row }">{{ currency.fmtNum(row.cash || 0) }}</template></el-table-column>
          <el-table-column label="应收" width="140"><template #default="{ row }">{{ currency.fmtNum(row.receivable || 0) }}</template></el-table-column>
          <el-table-column label="毛利率" width="100"><template #default="{ row }">{{ ((row.gm || 0) * 100).toFixed(1) }}%</template></el-table-column>
        </el-table>
      </el-card>
    </div>
  </PageContainer>
</template>
