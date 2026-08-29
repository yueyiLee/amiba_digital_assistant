<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { analysisApi } from '@/api/modules';
import { useCurrencyStore } from '@/stores/currency';
import BaseChart from '@/components/BaseChart.vue';
import MetricCard from '@/components/MetricCard.vue';
import PageContainer from '@/components/PageContainer.vue';
import DateRangePicker from '@/components/DateRangePicker.vue';
import { Document, Warning } from '@element-plus/icons-vue';

const currency = useCurrencyStore();
const data = ref<any>(null);
const loading = ref(false);
const rangeRef = ref<any>(null);

function range() {
  return rangeRef.value || { startDate: '', endDate: '' };
}
async function load() { loading.value = true; try { data.value = await analysisApi.contract(range()); } finally { loading.value = false; } }
const k = computed(() => data.value?.kpi || {});
const statusChart = computed(() => {
  const s = data.value?.status_summary || { active: 0, done: 0, paused: 0 };
  return { labels: ['履行中', '已完结', '已暂停'], datasets: [{ data: [s.active, s.done, s.paused], backgroundColor: ['#1677FF', '#52C41A', '#FF4D4F'] }] };
});
const overdue = computed(() => (data.value?.overdue || []).filter((o: any) => o.status === 'overdue'));
onMounted(load);
</script>

<template>
  <PageContainer title="合同分析">
    <template #actions>
      <DateRangePicker v-model="rangeRef" default-mode="month" @change="load" />
    </template>
    <div v-loading="loading">
      <div class="grid grid-cols-3 gap-4">
        <MetricCard label="合同总数" :value="k.contract_count || 0" :icon="Document" accent="#1677FF" />
        <MetricCard label="合同金额" :value="currency.fmtNum(k.contract_amount || 0)" accent="#13C2C2" />
        <MetricCard label="逾期合同" :value="overdue.length" :icon="Warning" accent="#FF4D4F" />
      </div>
      <el-card class="mt-4" shadow="hover"><template #header><span class="font-medium">合同状态分布</span></template><BaseChart type="doughnut" :data="statusChart" :height="260" /></el-card>
      <el-card class="mt-4" shadow="hover">
        <template #header><span class="flex items-center gap-2 font-medium"><Warning class="text-danger" /> 逾期合同明细</span></template>
        <el-table :data="overdue" stripe border>
          <el-table-column label="合同" min-width="200"><template #default="{ row }">#{{ row.id }} · {{ row.customer_name }}</template></el-table-column>
          <el-table-column label="到期日" width="140"><template #default="{ row }">{{ row.end_date }}</template></el-table-column>
          <el-table-column label="状态" width="100"><el-tag size="small" type="danger">逾期</el-tag></el-table-column>
          <el-table-column label="执行进度" width="160">
            <template #default="{ row }">
              <el-progress :percentage="Math.min(100, Math.round((row.collected_amount / (row.total_amount || 1)) * 100))" />
            </template>
          </el-table-column>
        </el-table>
        <div v-if="!overdue.length" class="text-center text-ink-sub py-4">无逾期合同</div>
      </el-card>
    </div>
  </PageContainer>
</template>
