<script setup lang="ts">
import { ref } from 'vue';
import { ElMessage } from 'element-plus';
import { useDataStore } from '@/stores/data';
import { useCurrencyStore } from '@/stores/currency';
import { settingsApi } from '@/api/modules';
import PageContainer from '@/components/PageContainer.vue';

const data = useDataStore();
const currency = useCurrencyStore();

const currencyCode = ref(
  data.settings.currency === '$' ? 'USD' : data.settings.currency === '€' ? 'EUR' : 'CNY',
);
const exportFormat = ref((data.settings.export_format || 'CSV').toUpperCase());

async function save() {
  const symbol = currencyCode.value === 'USD' ? '$' : currencyCode.value === 'EUR' ? '€' : '¥';
  await settingsApi.update({ currency: symbol, export_format: exportFormat.value });
  currency.setCurrency(currencyCode.value);
  ElMessage.success('设置已保存，金额将按该币种汇率折算显示');
  await data.refresh();
}
</script>

<template>
  <PageContainer title="显示设置" subtitle="默认显示币种与导出格式">
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <el-card shadow="hover">
        <template #header><span class="font-medium">显示币种</span></template>
        <el-radio-group v-model="currencyCode">
          <el-radio-button value="CNY">人民币 ¥</el-radio-button>
          <el-radio-button value="USD">美元 $</el-radio-button>
          <el-radio-button value="EUR">欧元 €</el-radio-button>
        </el-radio-group>
        <p class="text-xs text-ink-sub mt-3">金额以人民币存储，显示时按实时汇率折算。当前汇率：1 CNY ≈ {{ currency.rateInfo.rate }} {{ currency.rateInfo.name }}（{{ currency.rateInfo.source }}）</p>
      </el-card>
      <el-card shadow="hover">
        <template #header><span class="font-medium">导出格式</span></template>
        <el-radio-group v-model="exportFormat">
          <el-radio-button value="CSV">CSV</el-radio-button>
          <el-radio-button value="JSON">JSON</el-radio-button>
        </el-radio-group>
        <p class="text-xs text-ink-sub mt-3">导出仅支持 CSV / JSON 两种格式。</p>
      </el-card>
    </div>
    <div class="mt-4">
      <el-button type="primary" size="large" @click="save">保存设置</el-button>
    </div>
  </PageContainer>
</template>
