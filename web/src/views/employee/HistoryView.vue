<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useDataStore } from '@/stores/data';
import { employeeApi } from '@/api/modules';
import PageContainer from '@/components/PageContainer.vue';

const data = useDataStore();
const loading = ref(false);
const history = ref<any[]>([]);

async function load() {
  loading.value = true;
  try {
    history.value = await employeeApi.statusHistoryAll() as any[];
  } catch (e: any) {
    history.value = [];
  } finally {
    loading.value = false;
  }
}
function empName(id: number) {
  const e = data.employees.find((x: any) => x.id === id);
  return e ? e.name : '#' + id;
}
onMounted(load);
</script>

<template>
  <PageContainer title="员工变更历史" subtitle="入职 / 离职 / 复职与岗位时薪变更记录">
    <el-card shadow="hover" v-loading="loading">
      <el-timeline>
        <el-timeline-item
          v-for="(h, i) in history"
          :key="i"
          :timestamp="h.changed_date"
          :type="h.changeType === '离职' ? 'danger' : h.changeType === '复职' ? 'success' : 'primary'"
          placement="top"
        >
          <div class="text-sm">
            <b>{{ empName(h.employee_id) }}</b>
            <span class="ml-1">{{ h.changeType }}</span>
            <span v-if="h.position" class="text-ink-sub ml-2">岗位：{{ h.position }}</span>
            <span v-if="h.hourly_rate" class="text-ink-sub ml-2">时薪：{{ h.hourly_rate }}</span>
          </div>
          <div v-if="h.note" class="text-xs text-ink-sub mt-1">{{ h.note }}</div>
        </el-timeline-item>
        <div v-if="!history.length && !loading" class="p-6 text-center text-ink-sub">暂无变更记录</div>
      </el-timeline>
    </el-card>
  </PageContainer>
</template>
