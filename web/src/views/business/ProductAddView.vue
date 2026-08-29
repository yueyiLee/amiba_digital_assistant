<script setup lang="ts">
import { ref, reactive } from 'vue';
import { ElMessage } from 'element-plus';
import { productApi } from '@/api/modules';
import PageContainer from '@/components/PageContainer.vue';

const form = reactive({ name: '', spec: '', unit: '', cost_price: '', price: '' });
const loading = ref(false);

async function submit() {
  if (!form.name) return ElMessage.error('商品名称必填');
  loading.value = true;
  try {
    await productApi.create({
      name: form.name, spec: form.spec, unit: form.unit,
      cost_price: form.cost_price ? Number(form.cost_price) : undefined,
      price: form.price ? Number(form.price) : undefined,
    });
    ElMessage.success('商品已添加');
    Object.assign(form, { name: '', spec: '', unit: '', cost_price: '', price: '' });
  } catch (e: any) {
    ElMessage.error('添加失败：' + e.message);
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <PageContainer title="新增商品" subtitle="维护商品规格与价格">
    <el-card shadow="hover" class="max-w-2xl">
      <el-form label-position="top">
        <el-form-item label="商品名称" required><el-input v-model="form.name" /></el-form-item>
        <el-form-item label="规格"><el-input v-model="form.spec" placeholder="如：500ml×24瓶/箱" /></el-form-item>
        <el-form-item label="单位"><el-input v-model="form.unit" placeholder="箱 / 件 / 个" /></el-form-item>
        <el-form-item label="成本单价"><el-input v-model="form.cost_price" type="number" step="0.01" /></el-form-item>
        <el-form-item label="销售单价"><el-input v-model="form.price" type="number" step="0.01" /></el-form-item>
        <el-button type="primary" size="large" :loading="loading" @click="submit">保存商品</el-button>
      </el-form>
    </el-card>
  </PageContainer>
</template>
