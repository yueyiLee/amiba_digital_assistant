<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { analysisApi } from '@/api/modules';
import { useCurrencyStore } from '@/stores/currency';
import BaseChart from '@/components/BaseChart.vue';
import MetricCard from '@/components/MetricCard.vue';
import PageContainer from '@/components/PageContainer.vue';
import DateRangePicker from '@/components/DateRangePicker.vue';
import { Money, Warning } from '@element-plus/icons-vue';

const currency = useCurrencyStore();
const data = ref<any>(null);
const loading = ref(false);
const rangeRef = ref<any>(null);
const COLORS = ['#1677FF', '#13C2C2', '#52C41A', '#FAAD14', '#FF4D4F', '#722ED1', '#FF7A45', '#EB2F96'];

function range() {
  return rangeRef.value || { startDate: '', endDate: '' };
}
async function load() { loading.value = true; try { data.value = await analysisApi.expense(range()); } finally { loading.value = false; } }
const k = computed(() => data.value?.kpi || {});

const pieChart = computed(() => {
  const rows = data.value?.by_type || [];
  return { labels: rows.map((r: any) => r.type), datasets: [{ data: rows.map((r: any) => currency.convert(r.amount || 0)), backgroundColor: rows.map((_: any, i: number) => COLORS[i % COLORS.length]) }] };
});
const trendChart = computed(() => {
  const rows = data.value?.trend?.rows || [];
  const types = Array.from(new Set(rows.flatMap((r: any) => r.buckets ? Object.keys(r.buckets) : [])));
  return {
    labels: rows.map((r: any) => r.label || r.period),
    datasets: types.map((t: any, i: number) => ({
      label: t,
      data: rows.map((r: any) => currency.convert((r.buckets && r.buckets[t]) || 0)),
      backgroundColor: COLORS[i % COLORS.length],
      stack: 's',
    })),
  };
});
onMounted(load);
</script>

<template>
  <PageContainer title="支出分析">
    <template #actions>
      <DateRangePicker v-model="rangeRef" default-mode="month" @change="load" />
    </template>
    <div v-loading="loading">
      <div class="grid grid-cols-3 gap-4">
        <MetricCard label="总支出" :value="currency.fmtNum(k.total_expense || 0)" :icon="Money" accent="#FF4D4F" />
        <MetricCard label="材料采购" :value="currency.fmtNum(k.material || 0)" accent="#1677FF" />
        <MetricCard label="工资支出" :value="currency.fmtNum(k.salary || 0)" accent="#13C2C2" />
      </div>
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
        <el-card shadow="hover"><template #header><span class="font-medium">支出分类占比</span></template><BaseChart type="doughnut" :data="pieChart" :height="280" /></el-card>
        <el-card shadow="hover"><template #header><span class="font-medium">分类支出趋势（堆叠）</span></template><BaseChart type="bar" :data="trendChart" :height="280" /></el-card>
      </div>
      <el-card class="mt-4" shadow="hover">
        <template #header><span class="flex items-center gap-2 font-medium"><Warning class="text-warning" /> 重点监控（超阈值支出项）</span></template>
        <el-table :data="data?.watchlist || []" stripe border>
          <el-table-column prop="type" label="类型" width="140" />
          <el-table-column prop="name" label="项目" min-width="160" />
          <el-table-column label="金额" width="140"><template #default="{ row }">{{ currency.fmtNum(row.amount || 0) }}</template></el-table-column>
          <el-table-column label="占比" width="120"><template #default="{ row }">{{ ((row.share || 0) * 100).toFixed(1) }}%</template></el-table-column>
        </el-table>
        <div v-if="!(data?.watchlist || []).length" class="text-center text-ink-sub py-4">无超阈值支出</div>
      </el-card>
    </div>
  </PageContainer>
</template>
