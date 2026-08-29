<script setup lang="ts">
import { ref, reactive, computed, onMounted, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useDataStore } from '@/stores/data';
import { useCurrencyStore } from '@/stores/currency';
import { transactionApi, inventoryApi } from '@/api/modules';
import BaseChart from '@/components/BaseChart.vue';
import DateRangePicker from '@/components/DateRangePicker.vue';
import type { DateRange } from '@/components/DateRangePicker.vue';

const data = useDataStore();
const currency = useCurrencyStore();
const { unitList, inventory } = storeToRefs(data);

const rangeRef = ref<DateRange | null>(null);
const unit = ref('全公司');
const loading = ref(false);

const units = computed(() => unitList.value);

// 当前时间区间（默认回退到本月，保证初始渲染有值）
const range = computed<DateRange>(() => rangeRef.value || { startDate: '', endDate: '' });

// ===== 指标状态 =====
const k = reactive({
  salesIncome: 0, cashIncome: 0, otherIncome: 0, totalIncome: 0, receivable: 0,
  materialCost: 0, processCost: 0, miscCost: 0, addedValue: 0, totalSalary: 0, taxCost: 0,
  totalExpense: 0, cashExpense: 0, payable: 0, profit: 0, totalHours: 0,
  unitAddedValue: 0, unitSalary: 0, unitProfit: 0,
});
const trend = ref<any>(null);
const expenseCat = ref<any>(null);
const incomeCat = ref<any>(null);

// ===== 计算逻辑（移植自 calculator.js / dashboard.js）=====
function getUnitList(u: string) {
  const all = units.value;
  const set = new Set<string>();
  if (u === '全公司') all.forEach((x: string) => set.add(x));
  else set.add(u);
  return set;
}

function calculateMetrics(
  txns: any[],
  u: string,
  workHours: any[],
  employees: any[],
  whMonths: { ym: string; y: number; m: number },
) {
  const allUnits = units.value;
  const txUnits = u === '全公司' ? allUnits : [u];
  const txUnitSet = new Set(txUnits);

  const I = (t: any) => {
    let v = 0;
    if (t.type === '收入') v = Number(t.amount) || 0;
    else if (t.type === '支出') v = -(Number(t.amount) || 0);
    return v;
  };
  const O = (t: any) => Math.abs(Number(t.amount) || 0);

  const salesIncome = txns.filter((t) => t.type === '收入' && !t.customer_id).reduce((s, t) => s + I(t), 0);
  const cashIncome = txns.filter((t) => t.type === '收入' && t.category === '现金').reduce((s, t) => s + I(t), 0);
  const otherIncome = txns.filter((t) => t.type === '收入' && t.customer_id && t.category !== '现金').reduce((s, t) => s + I(t), 0);
  const totalIncome = txns.filter((t) => t.type === '收入').reduce((s, t) => s + I(t), 0);

  const receivable = txns
    .filter((t) => t.type === '收入' && t.customer_id && t.category !== '现金')
    .reduce((s, t) => s + (t.product_id ? O(t) : 0), 0);

  const materialCost = txns.filter((t) => t.type === '支出' && t.category === '材料').reduce((s, t) => s + O(t), 0);
  const processCost = txns.filter((t) => t.type === '支出' && t.category === '加工').reduce((s, t) => s + O(t), 0);
  const miscCost = txns.filter((t) => t.type === '支出' && !['材料', '加工', '费用', '人工', '税收', '现金'].includes(t.category || '')).reduce((s, t) => s + O(t), 0);

  const addedValue = totalIncome - materialCost - processCost - miscCost;

  const activeEmployees = new Set(
    employees.filter((e: any) => e.status === 'active' || e.status === '在职').map((e: any) => e.id),
  );
  const totalSalary = workHours
    .filter((w: any) => activeEmployees.has(w.employee_id ?? w.employeeId) && whMonths.y && w.month === whMonths.ym)
    .reduce((s: number, w: any) => s + Number(w.hours ?? 0) * (Number(w.hourly_rate ?? w.hourlyRate) || 0), 0);

  const taxCost = txns.filter((t) => t.type === '支出' && t.category === '税收').reduce((s, t) => s + O(t), 0);
  const totalExpense = txns.filter((t) => t.type === '支出').reduce((s, t) => s + O(t), 0);
  const cashExpense = txns.filter((t) => t.type === '支出' && t.category === '现金').reduce((s, t) => s + O(t), 0);
  const payable = txns.filter((t) => t.type === '支出' && t.category === '费用').reduce((s, t) => s + O(t), 0);

  const profit = addedValue - totalSalary - taxCost;
  const totalHours = workHours
    .filter((w: any) => activeEmployees.has(w.employee_id ?? w.employeeId) && whMonths.y && w.month === whMonths.ym)
    .reduce((s: number, w: any) => s + Number(w.hours ?? 0), 0);

  const unitAddedValue = totalHours ? addedValue / totalHours : 0;
  const unitSalary = totalHours ? totalSalary / totalHours : 0;
  const unitProfit = totalHours ? profit / totalHours : 0;

  Object.assign(k, {
    salesIncome, cashIncome, otherIncome, totalIncome, receivable,
    materialCost, processCost, miscCost, addedValue, totalSalary, taxCost,
    totalExpense, cashExpense, payable, profit, totalHours,
    unitAddedValue, unitSalary, unitProfit,
  });
}

// ===== 图表构建（与原 dashboard.js 一致）=====
async function loadCharts(transactions: any[], whMonths: { ym: string; y: number; m: number }) {
  // 趋势图（按日）
  const days: string[] = [];
  const sd = new Date(range.value.startDate);
  const ed = new Date(range.value.endDate);
  for (let d = new Date(sd); d <= ed; d.setDate(d.getDate() + 1)) {
    days.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
  }
  const incMap = new Map<string, number>();
  const expMap = new Map<string, number>();
  transactions.forEach((t) => {
    const day = (t.date || '').slice(0, 10);
    if (!day) return;
    if (t.type === '收入') incMap.set(day, (incMap.get(day) || 0) + Number(t.amount || 0));
    else if (t.type === '支出') expMap.set(day, (expMap.get(day) || 0) + Number(t.amount || 0));
  });
  trend.value = {
    type: 'line',
    data: {
      labels: days,
      datasets: [
        { label: '收入', data: days.map((d) => incMap.get(d) || 0), borderColor: '#1677FF', backgroundColor: 'rgba(22,119,255,0.12)', fill: true, tension: 0.3 },
        { label: '支出', data: days.map((d) => expMap.get(d) || 0), borderColor: '#FF4D4F', backgroundColor: 'rgba(255,77,79,0.10)', fill: true, tension: 0.3 },
      ],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { position: 'top' } },
      scales: { y: { beginAtZero: true } },
    },
  };

  const unitSet = getUnitList(unit.value);

  // 支出构成
  const expByCat = new Map<string, number>();
  transactions.filter((t) => t.type === '支出').forEach((t) => {
    if (unitSet.has(t.unit || '全公司') || unit.value === '全公司') {
      const c = t.category || '其他';
      expByCat.set(c, (expByCat.get(c) || 0) + Number(t.amount || 0));
    }
  });
  const expCats = Array.from(expByCat.entries());
  expenseCat.value = {
    type: 'doughnut',
    data: {
      labels: expCats.map((e) => e[0]),
      datasets: [{ data: expCats.map((e) => e[1]), backgroundColor: ['#FF4D4F', '#FF7A45', '#FFC53D', '#73D13D', '#36CFC9', '#597EF7', '#9254DE'] }],
    },
    options: { responsive: true, maintainAspectRatio: false },
  };

  // 收入构成
  const incByCat = new Map<string, number>();
  transactions.filter((t) => t.type === '收入').forEach((t) => {
    if (unitSet.has(t.unit || '全公司') || unit.value === '全公司') {
      const c = t.customer_id ? '客户收入' : (t.category === '现金' ? '现金收入' : '其他收入');
      incByCat.set(c, (incByCat.get(c) || 0) + Number(t.amount || 0));
    }
  });
  const incCats = Array.from(incByCat.entries());
  incomeCat.value = {
    type: 'doughnut',
    data: {
      labels: incCats.map((e) => e[0]),
      datasets: [{ data: incCats.map((e) => e[1]), backgroundColor: ['#1677FF', '#13C2C2', '#52C41A', '#FAAD14'] }],
    },
    options: { responsive: true, maintainAspectRatio: false },
  };
}

// ===== 加载 =====
async function load() {
  loading.value = true;
  try {
    const { startDate, endDate } = range.value;
    const txnsRaw = await transactionApi.list({
      unit: unit.value === '全公司' ? undefined : unit.value,
      startDate, endDate,
    }) as any;
    // 后端返回 camelCase，映射回原 Calculator 使用的 snake_case
    const txns = ((txnsRaw && txnsRaw.items) || txnsRaw || []).map((t: any) => ({
      ...t,
      customer_id: t.customerId ?? t.customer_id ?? null,
      product_id: t.productId ?? t.product_id ?? null,
      contract_id: t.contractId ?? t.contract_id ?? null,
      amount: Number(t.amount || 0),
      type: t.type,
      unit: t.unit || '全公司',
      category: t.category || '',
      date: t.date,
    }));

    const whMonths = (() => {
      const now = new Date();
      const m = now.getMonth();
      // 若区间恰好等于上月，则按上月匹配工时月
      const lm = new Date(now.getFullYear(), m - 1, 1);
      const lmLast = new Date(now.getFullYear(), m, 0);
      const lmStart = `${lm.getFullYear()}-${String(lm.getMonth() + 1).padStart(2, '0')}-01`;
      const lmEnd = `${lmLast.getFullYear()}-${String(lmLast.getMonth() + 1).padStart(2, '0')}-${String(lmLast.getDate()).padStart(2, '0')}`;
      if (startDate === lmStart && endDate === lmEnd) {
        return { ym: `${lm.getFullYear()}-${String(lm.getMonth() + 1).padStart(2, '0')}`, y: lm.getFullYear(), m: lm.getMonth() + 1 };
      }
      // 非本月（区间跨度跨月到年/自定义）时，按区间起始月匹配工时
      if (startDate !== `${now.getFullYear()}-${String(m + 1).padStart(2, '0')}-01` || endDate !== `${now.getFullYear()}-${String(m + 1).padStart(2, '0')}-${String(new Date(now.getFullYear(), m + 1, 0).getDate()).padStart(2, '0')}`) {
        return { ym: startDate.slice(0, 7), y: Number(startDate.slice(0, 4)), m: Number(startDate.slice(5, 7)) };
      }
      return { ym: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`, y: now.getFullYear(), m: now.getMonth() + 1 };
    })();

    const wh = data.workHours.map((w: any) => ({
      employee_id: w.employeeId ?? w.employee_id,
      hours: w.hours,
      month: w.month,
      hourly_rate: w.hourlyRate ?? w.hourly_rate ?? 0,
    }));
    const emps = data.employees.map((e: any) => ({
      id: e.id, status: e.status, hourly_rate: e.hourlyRate ?? e.hourly_rate ?? 0,
    }));

    calculateMetrics(txns, unit.value, wh, emps, whMonths);
    await loadCharts(txns, whMonths);
  } finally {
    loading.value = false;
  }
}

onMounted(async () => {
  if (!data.loaded) await data.refresh();
  await load();
});
watch([rangeRef, unit], () => load());

const fmt = (v: number) => currency.fmt(v);
const fmtHour = (v: number) => `${Number(v).toFixed(1)} 工时`;

const inventoryRows = computed(() =>
  (inventory.value || []).map((it: any) => ({
    product_name: it.productName ?? '-',
    category1: it.category1 ?? '-',
    category2: it.category2 ?? '-',
    quantity: Number(it.quantity || 0),
    avg_price: Number(it.avgPrice ?? it.avg_price ?? 0),
    value: Number(it.quantity || 0) * Number(it.avgPrice ?? it.avg_price ?? 0),
    updated_at: String(it.updatedAt ?? it.updated_at ?? '').slice(0, 10),
  })),
);
const inventoryTotal = computed(() => inventoryRows.value.reduce((s, r) => s + r.value, 0));
</script>

<template>
  <div class="dash">
    <el-card shadow="never" class="dash-top">
      <div class="filters">
        <DateRangePicker v-model="rangeRef" default-mode="month" @change="load" />
        <el-select v-model="unit" placeholder="阿米巴单元" style="width: 160px" :disabled="units.length <= 1">
          <el-option v-for="u in units" :key="u" :label="u" :value="u" />
        </el-select>
      </div>
    </el-card>

    <div class="rate-info-bar">
      <span class="rate-tag">汇率</span>
      1 {{ currency.rateInfo.base }} = {{ currency.fmtRate(currency.rateInfo.rate) }} {{ currency.rateInfo.currency }}
      <span :class="currency.rateInfo.isRealtime ? 'rate-tag' : 'rate-warn'">
        {{ currency.rateInfo.isRealtime ? '实时' : '固定' }}
      </span>
      <span class="rate-sub">更新于 {{ currency.rateInfo.date }}</span>
    </div>

    <div v-loading="loading">
      <!-- 收入模块 -->
      <section class="dash-module core-module">
        <div class="module-head">
          <span class="module-title">收入</span>
          <span class="module-sub">来自销售收入 / 现金收入 / 其他收入</span>
        </div>
        <div class="sub-group">
          <div class="sub-label income-label">收入类</div>
          <div class="metric-grid row5">
            <div class="metric-card"><div class="m-name">销售收入</div><div class="m-value">{{ fmt(k.salesIncome) }}</div></div>
            <div class="metric-card"><div class="m-name">现金收入</div><div class="m-value">{{ fmt(k.cashIncome) }}</div></div>
            <div class="metric-card"><div class="m-name">其他收入</div><div class="m-value">{{ fmt(k.otherIncome) }}</div></div>
            <div class="metric-card primary"><div class="m-name">总收入</div><div class="m-value">{{ fmt(k.totalIncome) }}</div></div>
            <div class="metric-card"><div class="m-name">应收</div><div class="m-value recv-amt">{{ fmt(k.receivable) }}</div></div>
          </div>
        </div>
      </section>

      <!-- 支出模块 -->
      <section class="dash-module">
        <div class="module-head">
          <span class="module-title">支出</span>
          <span class="module-sub">材料 / 加工 / 人工 / 税收 等</span>
        </div>
        <div class="sub-group">
          <div class="sub-label expense-label">支出类</div>
          <div class="metric-grid row5">
            <div class="metric-card"><div class="m-name">材料支出</div><div class="m-value">{{ fmt(k.materialCost) }}</div></div>
            <div class="metric-card"><div class="m-name">加工支出</div><div class="m-value">{{ fmt(k.processCost) }}</div></div>
            <div class="metric-card"><div class="m-name">杂费支出</div><div class="m-value">{{ fmt(k.miscCost) }}</div></div>
            <div class="metric-card"><div class="m-name">费用支出</div><div class="m-value">{{ fmt(k.payable) }}</div></div>
            <div class="metric-card"><div class="m-name">应付</div><div class="m-value">{{ fmt(k.payable) }}</div></div>
          </div>
          <div class="metric-grid row4" style="margin-top: 12px">
            <div class="metric-card"><div class="m-name">人工支出</div><div class="m-value">{{ fmt(k.totalSalary) }}</div></div>
            <div class="metric-card"><div class="m-name">税收支出</div><div class="m-value">{{ fmt(k.taxCost) }}</div></div>
            <div class="metric-card"><div class="m-name">现金支出</div><div class="m-value">{{ fmt(k.cashExpense) }}</div></div>
            <div class="metric-card primary"><div class="m-name">总支出</div><div class="m-value">{{ fmt(k.totalExpense) }}</div></div>
          </div>
        </div>
      </section>

      <!-- 附加值 / 利润 / 工时 模块 -->
      <section class="dash-module">
        <div class="module-head">
          <span class="module-title">附加值 · 利润 · 工时</span>
          <span class="module-sub">阿米巴核心经营指标</span>
        </div>
        <div class="metric-grid row6">
          <div class="metric-card highlight"><div class="m-name">附加值</div><div class="m-value">{{ fmt(k.addedValue) }}</div><div class="m-formula">收入-材料-加工-杂费</div></div>
          <div class="metric-card"><div class="m-name">每小时附加值</div><div class="m-value">{{ fmt(k.unitAddedValue) }}</div></div>
          <div class="metric-card highlight"><div class="m-name">总利润</div><div class="m-value">{{ fmt(k.profit) }}</div></div>
          <div class="metric-card"><div class="m-name">每小时利润</div><div class="m-value">{{ fmt(k.unitProfit) }}</div></div>
          <div class="metric-card"><div class="m-name">总工时</div><div class="m-value">{{ fmtHour(k.totalHours) }}</div></div>
          <div class="metric-card"><div class="m-name">每小时人工成本</div><div class="m-value">{{ fmt(k.unitSalary) }}</div></div>
        </div>
      </section>

      <!-- 图表 -->
      <div class="chart-grid">
        <div class="chart-card" style="grid-column: 1 / -1;">
          <div class="c-title">收支趋势</div>
          <div class="chart-box"><BaseChart v-if="trend" :config="trend" /></div>
        </div>
        <div class="chart-card">
          <div class="c-title">支出构成</div>
          <div class="chart-box"><BaseChart v-if="expenseCat" :config="expenseCat" /></div>
        </div>
        <div class="chart-card">
          <div class="c-title">收入构成</div>
          <div class="chart-box"><BaseChart v-if="incomeCat" :config="incomeCat" /></div>
        </div>
      </div>

      <!-- 库存总览 -->
      <section class="dash-module">
        <div class="module-head">
          <span class="module-title">库存总览</span>
          <span class="module-sub">库存总值：{{ fmt(inventoryTotal) }}</span>
        </div>
        <div class="table-wrap">
          <el-table :data="inventoryRows" size="small" max-height="320" empty-text="暂无库存">
            <el-table-column prop="product_name" label="商品" min-width="140" />
            <el-table-column prop="category1" label="分类1" min-width="100" />
            <el-table-column prop="category2" label="分类2" min-width="100" />
            <el-table-column prop="quantity" label="数量" width="90" align="right" />
            <el-table-column prop="avg_price" label="均价" width="110" align="right">
              <template #default="{ row }">{{ fmt(row.avg_price) }}</template>
            </el-table-column>
            <el-table-column prop="value" label="金额" width="120" align="right">
              <template #default="{ row }">{{ fmt(row.value) }}</template>
            </el-table-column>
            <el-table-column prop="updated_at" label="更新时间" width="120" />
          </el-table>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.dash { padding: 4px; }

/* 筛选条 */
.filters { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.filters .sep { color: #999; }
.dash-top { margin-bottom: 14px; }

/* 汇率信息栏（与原 rate-info-bar 一致） */
.rate-info-bar {
  background: #f0f9ff; border: 1px solid #bae6fd; border-radius: 6px;
  padding: 6px 12px; font-size: 12px; color: #0369a1; margin-bottom: 12px;
  display: flex; align-items: center; gap: 6px;
}
.rate-info-bar .rate-tag {
  background: #0284c7; color: #fff; padding: 1px 6px; border-radius: 3px; font-size: 11px;
}
.rate-info-bar .rate-warn {
  background: #f59e0b; color: #fff; padding: 1px 6px; border-radius: 3px; font-size: 11px;
}

/* 看板模块卡片（与原 dash-module 一致） */
.dash-module {
  margin-top: 18px; background: #fff; border: 1px solid #e2e8f0; border-radius: 12px;
  padding: 16px 18px; box-shadow: 0 1px 2px rgba(15,23,42,0.04);
}
.dash-module .module-head { display: flex; align-items: baseline; gap: 10px; margin-bottom: 14px; flex-wrap: wrap; }
.dash-module .module-title { font-size: 16px; font-weight: 600; color: #0f172a; }
.dash-module .module-sub { font-size: 12px; color: #94a3b8; }
.core-module { background: linear-gradient(180deg,#fbfaff 0%, #ffffff 60%); border-color: #c7d2fe; box-shadow: 0 2px 10px rgba(99,102,241,0.10); }
.core-module .module-title { color: #4338ca; }

/* 子分组标签（收入红 / 支出绿） */
.sub-group { margin-bottom: 14px; }
.sub-group:last-child { margin-bottom: 0; }
.sub-label {
  font-size: 12.5px; font-weight: 600; margin-bottom: 8px; display: inline-flex; align-items: center; gap: 6px;
  padding-left: 9px; position: relative;
}
.sub-label::before { content: ''; position: absolute; left: 0; top: 1px; bottom: 1px; width: 3px; border-radius: 2px; }
.sub-label.income-label { color: #E5484D; }
.sub-label.income-label::before { background: #E5484D; }
.sub-label.expense-label { color: #16A34A; }
.sub-label.expense-label::before { background: #16A34A; }

/* 指标网格 + 卡片（与原 metric-grid / metric-card 一致） */
.metric-grid { display: grid; gap: 12px; }
.metric-grid.row2 { grid-template-columns: repeat(2, 1fr); }
.metric-grid.row3 { grid-template-columns: repeat(3, 1fr); }
.metric-grid.row4 { grid-template-columns: repeat(4, 1fr); }
.metric-grid.row5 { grid-template-columns: repeat(5, 1fr); }
.metric-grid.row6 { grid-template-columns: repeat(6, 1fr); }
.metric-card {
  background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; position: relative;
}
.metric-card.highlight { background: #fefce8; border-color: #fde047; }
.metric-card.primary { background: #eff6ff; border-color: #93c5fd; }
.metric-card .m-name { font-size: 13px; color: #64748b; margin-bottom: 6px; }
.metric-card .m-value { font-size: 24px; font-weight: 700; color: #0f172a; word-break: break-all; }
.metric-card .m-value.positive { color: #E5484D; }
.metric-card .m-value.negative { color: #16A34A; }
.metric-card .m-value.recv-amt { color: #F59E0B; }
.metric-card .m-sub { font-size: 11px; color: #94a3b8; margin-top: 4px; }
.metric-card .m-formula { font-size: 11px; color: #6366f1; background: #eef2ff; padding: 2px 6px; border-radius: 4px; display: inline-block; margin-top: 4px; }

/* 图表（与原 chart-grid / chart-card 一致） */
.chart-grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 12px; margin-top: 12px; }
.chart-card { background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; }
.chart-card .c-title { font-size: 14px; font-weight: 600; color: #334155; margin-bottom: 8px; }
.chart-box { height: 300px; }

/* 库存表格（与原 table-wrap 一致） */
.table-wrap { background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; overflow-x: auto; }

@media (max-width: 900px) {
  .chart-grid { grid-template-columns: 1fr; }
  .metric-grid.row3, .metric-grid.row4, .metric-grid.row5, .metric-grid.row6 { grid-template-columns: repeat(2, 1fr); }
}
@media (max-width: 600px) {
  .metric-grid.row3, .metric-grid.row4, .metric-grid.row5, .metric-grid.row6 { grid-template-columns: 1fr; }
}
</style>
