<script setup lang="ts">
import { ref, computed } from 'vue';
import { ElMessage } from 'element-plus';
import { useDataStore } from '@/stores/data';
import { useAuthStore } from '@/stores/auth';
import { settingsApi } from '@/api/modules';
import PageContainer from '@/components/PageContainer.vue';

const data = useDataStore();
const auth = useAuthStore();
const amoebaEnabled = ref((data.settings.amoeba_enabled ?? 'true') !== 'false');
const newUnit = ref('');
const units = computed(() => data.unitList);
const activeUnits = ref<string[]>(data.activeUnits);

function isChecked(u: string) {
  return u === '全公司' || activeUnits.value.includes(u);
}
function toggle(u: string, val: boolean) {
  if (u === '全公司') return;
  if (val) {
    if (!activeUnits.value.includes(u)) activeUnits.value.push(u);
  } else {
    activeUnits.value = activeUnits.value.filter((x) => x !== u);
  }
}
async function addUnit() {
  const name = newUnit.value.trim();
  if (!name) return ElMessage.error('单元名称不能为空');
  if (units.value.includes(name)) return ElMessage.error('单元名称已存在');
  const next = [...units.value, name];
  await settingsApi.update({ units: JSON.stringify(next), active_units: JSON.stringify([...activeUnits.value, name]) });
  newUnit.value = '';
  ElMessage.success('单元已添加');
  await data.refresh();
  activeUnits.value = data.activeUnits;
}
async function delUnit(u: string) {
  if (!auth.isAdmin) return ElMessage.warning('仅管理员可删除单元');
  const next = units.value.filter((x: string) => x !== u);
  await settingsApi.update({ units: JSON.stringify(next), active_units: JSON.stringify(activeUnits.value.filter((x: string) => x !== u)) });
  ElMessage.success('已删除');
  await data.refresh();
  activeUnits.value = data.activeUnits;
}
async function save() {
  let act = [...activeUnits.value];
  if (!act.includes('全公司')) act.unshift('全公司');
  await settingsApi.update({ amoeba_enabled: String(amoebaEnabled.value), active_units: JSON.stringify(act) });
  ElMessage.success('设置已保存');
  await data.refresh();
}
</script>

<template>
  <PageContainer title="部门设置" subtitle="阿米巴独立核算开关与经营单元管理">
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <el-card shadow="hover">
        <template #header><span class="font-medium">阿米巴独立核算</span></template>
        <div class="flex items-center justify-between">
          <span class="text-sm text-ink-sub">开启后支持按单元分账核算经营指标</span>
          <el-switch v-model="amoebaEnabled" />
        </div>
      </el-card>

      <el-card shadow="hover">
        <template #header><span class="font-medium">经营单元</span></template>
        <div class="space-y-2 mb-3">
          <div v-for="u in units" :key="u" class="flex items-center justify-between p-2 rounded-lg bg-bg">
            <label class="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" :checked="isChecked(u)" :disabled="u === '全公司'" @change="toggle(u, ($event.target as HTMLInputElement).checked)" />
              <span>{{ u }}</span>
            </label>
            <el-button v-if="u !== '全公司' && auth.isAdmin" size="small" text type="danger" @click="delUnit(u)">删除</el-button>
          </div>
        </div>
        <div class="flex gap-2">
          <el-input v-model="newUnit" placeholder="新单元名称" class="flex-1" @keyup.enter="addUnit" />
          <el-button type="primary" @click="addUnit">添加</el-button>
        </div>
      </el-card>
    </div>
    <div class="mt-4">
      <el-button type="primary" size="large" @click="save">保存设置</el-button>
    </div>
  </PageContainer>
</template>
