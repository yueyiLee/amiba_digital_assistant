<script setup lang="ts">
import { reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { User, Lock } from '@element-plus/icons-vue';
import { useAuthStore } from '@/stores/auth';

const router = useRouter();
const auth = useAuthStore();
const loading = ref(false);
const formRef = ref();
const form = reactive({ username: '', password: '' });
const rules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
};

async function onSubmit() {
  if (!formRef.value) return;
  await formRef.value.validate(async (valid: boolean) => {
    if (!valid) return;
    loading.value = true;
    try {
      await auth.login(form.username.trim(), form.password);
      ElMessage.success('登录成功，欢迎回来！');
      router.replace('/dashboard');
    } catch (err: any) {
      ElMessage.error(err.message || '登录失败');
    } finally {
      loading.value = false;
    }
  });
}
</script>

<template>
  <div class="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#1677FF] to-[#13C2C2]">
    <div class="w-[400px] bg-white rounded-2xl shadow-2xl p-9 hover-card">
      <div class="flex flex-col items-center mb-8">
        <div class="w-14 h-14 rounded-xl bg-gradient-to-br from-[#1677FF] to-[#13C2C2] flex items-center justify-center text-white text-2xl font-bold shadow-lg">
          阿
        </div>
        <h1 class="mt-4 text-xl font-semibold text-ink">阿米巴经营数字助手</h1>
        <p class="text-sm text-ink-sub mt-1">登录以管理你的经营数据</p>
      </div>

      <el-form ref="formRef" :model="form" :rules="rules" @submit.prevent="onSubmit">
        <el-form-item prop="username">
          <el-input v-model="form.username" size="large" placeholder="用户名" :prefix-icon="User" />
        </el-form-item>
        <el-form-item prop="password">
          <el-input
            v-model="form.password"
            size="large"
            type="password"
            placeholder="密码"
            :prefix-icon="Lock"
            show-password
            @keyup.enter="onSubmit"
          />
        </el-form-item>
        <button
          class="w-full h-11 rounded-lg bg-primary text-white font-medium text-base hover:bg-primary-dark active:scale-[0.99] transition cursor-pointer disabled:opacity-60"
          :disabled="loading"
          @click="onSubmit"
        >
          {{ loading ? '登录中...' : '登 录' }}
        </button>
      </el-form>
    </div>
  </div>
</template>
