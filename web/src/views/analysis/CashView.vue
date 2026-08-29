<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { analysisApi } from '@/api/modules';
import { useCurrencyStore } from '@/stores/currency';
import BaseChart from '@/components/BaseChart.vue';
import MetricCard from '@/components/MetricCard.vue';
import PageContainer from '@/components/PageContainer.vue';
import DateRangePicker from '@/components/DateRangePicker.vue';
import { Wallet, DataLine, ArrowUp } from '@element-plus/icons-vue';

const currency = useCurrencyStore();
const data = ref<any>(null);
const loading = ref(false);
const rangeRef = ref<any>(null);

function range() {
  return rangeRef.value || { startDate: '', endDate: '' };
}
async function load() { loading.value = true; try { data.value = await analysisApi.cash(range()); } finally { loading.value = false; } }
const k = computed(() => data.value?.kpi || {});

const cashChart = computed(() => {
  const rows = data.value?.rows || [];
  return {
    labels: rows.map((r: any) => r.period),
    datasets: [
      { label: '经营现金流入', data: rows.map((r: any) => currency.convert(r.inflow || 0)), borderColor: '#1677FF', backgroundColor: 'rgba(22,119,255,0.15)', fill: true, tension: 0.3 },
      { label: '经营现金流出', data: rows.map((r: any) => currency.convert(r.outflow || 0)), borderColor: '#FF4D4F', backgroundColor: 'rgba(255,77,79,0.12)', fill: true, tension: 0.3 },
      { label: '净现金流', data: rows.map((r: any) => currency.convert((r.inflow || 0) - (r.outflow || 0))), borderColor: '#52C41A', borderDash: [5, 5], tension: 0.3 },
    ],
  };
});
onMounted(load);
</script>

<template>
  <PageContainer title="现金流分析">
    <template #actions>
      <DateRangePicker v-model="rangeRef" default-mode="month" @change="load" />
    </template>
    <div v-loading="loading">
      <div class="grid grid-cols-3 gap-4">
        <MetricCard label="经营现金流入" :value="currency.fmtNum(k.inflow || 0)" :icon="DataLine" accent="#1677FF" />
        <MetricCard label="经营现金流出" :value="currency.fmtNum(k.outflow || 0)" :icon="Wallet" accent="#FF4D4F" />
        <MetricCard label="净现金流" :value="currency.fmtNum(k.net || 0)" :icon="ArrowUp" accent="#52C41A" />
      </div>
      <el-card class="mt-4" shadow="hover"><template #header><span class="font-medium">现金流趋势</span></template><BaseChart type="line" :data="cashChart" :height="300" /></el-card>
    </div>
  </PageContainer>
</template>
