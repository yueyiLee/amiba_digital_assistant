<script setup lang="ts">
import { ref, computed, watch } from 'vue';

export interface DateRange {
  startDate: string;
  endDate: string;
}

interface Preset {
  label: string;
  mode: string;
  getRange: () => DateRange;
}

function pad(n: number) {
  return String(n).padStart(2, '0');
}
function ymd(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// 全局统一的内置快捷项（所有分析页共用同一套计算逻辑，保证一致）
const ALL_PRESETS: Preset[] = [
  {
    label: '本月',
    mode: 'month',
    getRange: () => {
      const n = new Date();
      const last = new Date(n.getFullYear(), n.getMonth() + 1, 0);
      return { startDate: `${n.getFullYear()}-${pad(n.getMonth() + 1)}-01`, endDate: ymd(last) };
    },
  },
  {
    label: '上月',
    mode: 'lastMonth',
    getRange: () => {
      const n = new Date();
      const lm = new Date(n.getFullYear(), n.getMonth() - 1, 1);
      const last = new Date(n.getFullYear(), n.getMonth(), 0);
      return { startDate: ymd(lm), endDate: ymd(last) };
    },
  },
  { label: '今年', mode: 'thisYear', getRange: () => { const y = new Date().getFullYear(); return { startDate: `${y}-01-01`, endDate: `${y}-12-31` }; } },
  {
    label: '上年',
    mode: 'lastYear',
    getRange: () => {
      const y = new Date().getFullYear() - 1;
      return { startDate: `${y}-01-01`, endDate: `${y}-12-31` };
    },
  },
];

const props = withDefaults(
  defineProps<{
    modelValue?: DateRange | null;
    /** 启用的快捷项 mode 列表，未提供则用全部内置项 */
    presets?: string[];
    /** 默认选中的快捷项 mode */
    defaultMode?: string;
    /** 日期格式 */
    valueFormat?: string;
    /** 是否禁用 */
    disabled?: boolean;
    /** 占位文案 */
    placeholder?: string;
  }>(),
  {
    modelValue: null,
    presets: () => ['month', 'lastMonth', 'thisYear', 'lastYear'],
    defaultMode: 'month',
    valueFormat: 'YYYY-MM-DD',
    disabled: false,
    placeholder: '选择日期范围',
  },
);

const emit = defineEmits<{
  (e: 'update:modelValue', v: DateRange): void;
  (e: 'change', v: DateRange): void;
}>();

const activePresets = computed<Preset[]>(() => {
  if (props.presets && props.presets.length) {
    return props.presets
      .map((m) => ALL_PRESETS.find((p) => p.mode === m))
      .filter((p): p is Preset => !!p);
  }
  return ALL_PRESETS;
});

const activeMode = ref<string>(props.defaultMode);
const customRange = ref<[string, string] | null>(null);

function initFromProps() {
  if (props.modelValue?.startDate && props.modelValue?.endDate) {
    customRange.value = [props.modelValue.startDate, props.modelValue.endDate];
    activeMode.value = 'custom';
  } else {
    const p = activePresets.value.find((x) => x.mode === activeMode.value);
    if (p) customRange.value = [p.getRange().startDate, p.getRange().endDate];
  }
}
initFromProps();

const pickerValue = computed<[string, string] | null>({
  get: () => customRange.value,
  set: (v) => {
    customRange.value = v;
    if (v && v[0] && v[1]) {
      activeMode.value = 'custom';
      emitRange({ startDate: v[0], endDate: v[1] });
    }
  },
});

function selectPreset(mode: string) {
  if (mode === 'custom') {
    // 点击自定义：若已有选择保持不变，否则默认取第一项预设范围并打开面板由用户调整
    return;
  }
  const p = activePresets.value.find((x) => x.mode === mode);
  if (!p) return;
  activeMode.value = mode;
  const r = p.getRange();
  customRange.value = [r.startDate, r.endDate];
  emitRange(r);
}

function emitRange(r: DateRange) {
  emit('update:modelValue', r);
  emit('change', r);
}

watch(
  () => props.modelValue,
  (v) => {
    if (v?.startDate && v?.endDate) {
      customRange.value = [v.startDate, v.endDate];
    }
  },
);
</script>

<template>
  <div class="date-range-picker">
    <el-radio-group :model-value="activeMode" :disabled="disabled" size="default" @update:model-value="selectPreset($event as string)">
      <el-radio-button v-for="p in activePresets" :key="p.mode" :value="p.mode">{{ p.label }}</el-radio-button>
      <el-radio-button value="custom">自定义</el-radio-button>
    </el-radio-group>
    <el-date-picker
      v-model="pickerValue"
      type="daterange"
      :value-format="valueFormat"
      :format="valueFormat"
      unlink-panels
      range-separator="~"
      :start-placeholder="placeholder"
      :end-placeholder="placeholder"
      :disabled="disabled"
      :clearable="false"
      style="width: 240px; margin-left: 10px; vertical-align: middle"
    />
  </div>
</template>

<style scoped>
.date-range-picker { display: inline-flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.range-text { font-size: 12px; color: #909399; margin-left: 4px; }
</style>
