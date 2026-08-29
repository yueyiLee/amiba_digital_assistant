<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { useRouter } from 'vue-router';
import { analysisApi } from '@/api/modules';
import { useCurrencyStore } from '@/stores/currency';
import MetricCard from '@/components/MetricCard.vue';
import PageContainer from '@/components/PageContainer.vue';
import DateRangePicker from '@/components/DateRangePicker.vue';
import { Warning, DataLine, ArrowUp, PieChart } from '@element-plus/icons-vue';

const router = useRouter();
const currency = useCurrencyStore();
const loading = ref(false);
const data = ref<any>(null);
const rangeRef = ref<any>(null);

function range() {
  return rangeRef.value || { startDate: '', endDate: '' };
}
async function load() {
  loading.value = true;
  try {
    data.value = await analysisApi.overview(range());
  } catch (e: any) {}
  finally {
    loading.value = false;
  }
}
const k = computed(() => data.value?.kpi || {});
const alertColor = (lv: string) => (lv === 'red' ? '#FF4D4F' : '#FAAD14');
onMounted(load);
</script>

<template>
  <PageContainer title="经营分析总览">
    <template #actions>
      <DateRangePicker v-model="rangeRef" default-mode="month" @change="load" />
    </template>
    <div v-loading="loading">
      <div class="grid grid-cols-2 md:grid-cols-3 gap-4">
        <MetricCard label="销售收入" :value="currency.fmtNum(k.sales_income || 0)" :icon="DataLine" accent="#1677FF" />
        <MetricCard label="应收账款" :value="currency.fmtNum(k.receivable || 0)" :icon="PieChart" accent="#FAAD14" />
        <MetricCard label="附加价值" :value="currency.fmtNum(k.added_value || 0)" accent="#13C2C2" />
        <MetricCard label="单位时间附加价值" :value="(k.unit_added_value || 0) + ' /h'" accent="#0958D9" />
        <MetricCard label="总支出" :value="currency.fmtNum(k.total_expense || 0)" :icon="Warning" accent="#FF4D4F" />
        <MetricCard label="总利润" :value="currency.fmtNum(k.total_profit || 0)" :icon="ArrowUp" accent="#52C41A" />
      </div>

      <el-card v-if="data?.alerts?.length" class="mt-4" shadow="hover">
        <template #header><span class="flex items-center gap-2 font-medium"><Warning class="text-warning" /> 经营预警</span></template>
        <div class="space-y-2">
          <div v-for="(a, i) in data.alerts" :key="i" class="flex items-center gap-3 p-2 rounded-lg" :style="{ background: alertColor(a.level) + '12' }">
            <span class="w-2 h-2 rounded-full shrink-0" :style="{ background: alertColor(a.level) }"></span>
            <div class="flex-1 text-sm"><b>{{ a.title }}</b><span class="text-ink-sub ml-2">{{ a.sub }}</span></div>
            <el-button size="small" text type="primary" @click="router.push('/analysis/' + a.jump_to)">查看</el-button>
          </div>
        </div>
      </el-card>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
        <el-card shadow="hover">
          <template #header><span class="font-medium">Top5 客户（按应收）</span></template>
          <div class="space-y-2">
            <div v-for="(c, i) in (data?.top_customers || [])" :key="i" class="flex items-center justify-between p-2 rounded bg-bg">
              <div class="text-sm"><b>{{ c.name }}</b><span class="text-ink-sub ml-2">{{ c.sale ? currency.fmtNum(c.sale) : '' }}</span></div>
              <div class="text-sm font-medium" :class="c.status === 'risk' ? 'text-danger' : c.status === 'late' ? 'text-warning' : 'text-success'">{{ currency.fmtNum(c.receivable || 0) }}</div>
            </div>
            <div v-if="!data?.top_customers?.length" class="text-center text-ink-sub py-4">暂无数据</div>
          </div>
        </el-card>
        <el-card shadow="hover">
          <template #header><span class="font-medium">Top5 商品（按销售）</span></template>
          <div class="space-y-2">
            <div v-for="(p, i) in (data?.top_products || [])" :key="i" class="flex items-center justify-between p-2 rounded bg-bg">
              <div class="text-sm">{{ p.name }}</div>
              <div class="text-sm font-medium text-primary">{{ currency.fmtNum(p.sale || 0) }}</div>
            </div>
            <div v-if="!data?.top_products?.length" class="text-center text-ink-sub py-4">暂无数据</div>
          </div>
        </el-card>
      </div>
    </div>
  </PageContainer>
</template>
