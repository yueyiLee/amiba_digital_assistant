<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue';
import { ElMessage } from 'element-plus';
import { useDataStore } from '@/stores/data';
import { useCurrencyStore } from '@/stores/currency';
import { employeeApi } from '@/api/modules';
import PageContainer from '@/components/PageContainer.vue';

const data = useDataStore();
const currency = useCurrencyStore();
const month = ref(new Date().toISOString().slice(0, 7));
const rows = ref<any[]>([]);
const loading = ref(false);

const tableData = computed(() => {
  const wh = new Map(rows.value.map((r) => [r.employee_id, r]));
  return data.employees
    .filter((e: any) => (e.status || 'active') !== 'left')
    .map((e: any) => {
      const rec = wh.get(e.id);
      const hours = rec ? rec.hours : 0;
      return {
        id: e.id,
        name: e.name,
        position: e.position,
        rate: e.hourly_rate || 0,
        hours,
        salary: hours * (e.hourly_rate || 0),
        recId: rec ? rec.id : null,
      };
    });
});
const totalSalary = computed(() => tableData.value.reduce((s, r) => s + r.salary, 0));
const totalHours = computed(() => tableData.value.reduce((s, r) => s + r.hours, 0));

async function load() {
  loading.value = true;
  try {
    rows.value = await employeeApi.workHours(month.value) as any[];
  } catch (e: any) {
    ElMessage.error('加载失败：' + e.message);
  } finally {
    loading.value = false;
  }
}
async function save(row: any) {
  try {
    await employeeApi.upsertWorkHours(row.id, Number(row.hours) || 0, month.value);
    ElMessage.success(`${row.name} 的${month.value}工时已保存`);
    await load();
  } catch (e: any) {
    ElMessage.error('保存失败：' + e.message);
  }
}
onMounted(load);
</script>

<template>
  <PageContainer title="工时工资" subtitle="按月录入工时，自动核算工资（展示辅助，权威以系统为准）">
    <el-card shadow="hover">
      <div class="flex items-center justify-between mb-3">
        <el-date-picker v-model="month" type="month" value-format="YYYY-MM" @change="load" />
        <div class="text-sm">
          合计工时 <b class="text-primary">{{ totalHours }} h</b> ｜ 合计工资 <b class="text-primary">{{ currency.fmtNum(totalSalary) }}</b>
        </div>
      </div>
      <el-table :data="tableData" stripe border v-loading="loading">
        <el-table-column prop="name" label="姓名" width="120" />
        <el-table-column prop="position" label="岗位" width="140" />
        <el-table-column label="时薪" width="120">
          <template #default="{ row }">{{ currency.fmtRate(row.rate) }}</template>
        </el-table-column>
        <el-table-column label="本月工时(h)" width="200">
          <template #default="{ row }">
            <el-input v-model.number="row.hours" type="number" min="0" step="0.5" />
          </template>
        </el-table-column>
        <el-table-column label="核算工资" width="140">
          <template #default="{ row }">{{ currency.fmtNum(row.salary) }}</template>
        </el-table-column>
        <el-table-column label="操作" fixed="right">
          <template #default="{ row }">
            <el-button size="small" type="primary" @click="save(row)">保存</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>
  </PageContainer>
</template>
