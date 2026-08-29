<script setup lang="ts">
import { ref, reactive } from 'vue';
import { ElMessage } from 'element-plus';
import { customerApi } from '@/api/modules';
import PageContainer from '@/components/PageContainer.vue';

const form = reactive({ name: '', type: '', contact: '', address: '', notes: '' });
const loading = ref(false);
const types = ['企业客户', '个人客户', '渠道商', '供应商'];

async function submit() {
  if (!form.name) return ElMessage.error('客户名称必填');
  if (!form.type) return ElMessage.error('请选择客户类型');
  loading.value = true;
  try {
    await customerApi.create({ ...form });
    ElMessage.success('客户已添加');
    Object.assign(form, { name: '', type: '', contact: '', address: '', notes: '' });
  } catch (e: any) {
    ElMessage.error('添加失败：' + e.message);
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <PageContainer title="新增客户" subtitle="录入客户基础信息">
    <el-card shadow="hover" class="max-w-2xl">
      <el-form label-position="top">
        <el-form-item label="客户名称" required>
          <el-input v-model="form.name" placeholder="如：广州市天河区某某贸易有限公司" />
        </el-form-item>
        <el-form-item label="客户类型" required>
          <el-select v-model="form.type" placeholder="请选择" class="w-full">
            <el-option v-for="t in types" :key="t" :label="t" :value="t" />
          </el-select>
        </el-form-item>
        <el-form-item label="联系人">
          <el-input v-model="form.contact" />
        </el-form-item>
        <el-form-item label="地址">
          <el-input v-model="form.address" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.notes" type="textarea" :rows="3" />
        </el-form-item>
        <el-button type="primary" size="large" :loading="loading" @click="submit">保存客户</el-button>
      </el-form>
    </el-card>
  </PageContainer>
</template>
