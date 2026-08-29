<script setup lang="ts">
defineProps<{
  label: string;
  value: string | number;
  icon?: any;
  accent?: string; // 主题色
  sub?: string;
}>();
</script>

<template>
  <div class="bg-white rounded-xl shadow-card p-4 hover-card">
    <div class="flex items-start justify-between">
      <div class="min-w-0">
        <div class="text-sm text-ink-sub truncate">{{ label }}</div>
        <div class="text-2xl font-semibold mt-1" :style="accent ? { color: accent } : {}">
          {{ value }}
        </div>
        <div v-if="sub" class="text-xs text-ink-sub mt-1">{{ sub }}</div>
      </div>
      <div
        v-if="icon"
        class="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
        :style="{ background: (accent || '#1677FF') + '1A', color: accent || '#1677FF' }"
      >
        <el-icon :size="20"><component :is="icon" /></el-icon>
      </div>
    </div>
  </div>
</template>
