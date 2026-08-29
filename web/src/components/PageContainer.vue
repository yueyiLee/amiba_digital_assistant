<script setup lang="ts">
defineProps<{ title?: string; subtitle?: string }>();
</script>

<template>
  <div class="space-y-4">
    <div v-if="title || $slots.actions" class="flex items-center justify-between">
      <div>
        <h2 v-if="title" class="text-lg font-semibold text-ink">{{ title }}</h2>
        <p v-if="subtitle" class="text-sm text-ink-sub mt-0.5">{{ subtitle }}</p>
      </div>
      <div class="flex items-center gap-2">
        <slot name="actions" />
      </div>
    </div>
    <slot />
  </div>
</template>
