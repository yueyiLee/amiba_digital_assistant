<script setup lang="ts">
import { computed } from 'vue';
import { use } from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';
import { LineChart, BarChart, PieChart } from 'echarts/charts';
import {
  TooltipComponent,
  LegendComponent,
  GridComponent,
  TitleComponent,
} from 'echarts/components';
import VChart from 'vue-echarts';

use([
  CanvasRenderer,
  LineChart,
  BarChart,
  PieChart,
  TooltipComponent,
  LegendComponent,
  GridComponent,
  TitleComponent,
]);

type ChartType = 'line' | 'bar' | 'pie' | 'doughnut';

interface ChartDataset {
  label?: string;
  data: any[];
  backgroundColor?: any;
  borderColor?: any;
  fill?: boolean;
  tension?: number;
  stack?: string;
  borderDash?: number[];
}

interface ChartData {
  labels: any[];
  datasets: ChartDataset[];
}

interface ChartConfig {
  type: ChartType;
  data: ChartData;
  options?: any;
}

const props = defineProps<{
  type?: ChartType;
  data?: ChartData;
  config?: ChartConfig;
  height?: number;
}>();

const chartType = computed<ChartType>(() => props.config?.type || props.type || 'line');
const chartData = computed<ChartData>(
  () => props.config?.data || props.data || { labels: [], datasets: [] },
);
const chartOptions = computed(() => props.config?.options || undefined);

// 将 Chart.js 的 labels/datasets 数据格式转换为 ECharts option
function toOption(type: ChartType, cd: ChartData, extraOpts?: any): any {
  const labels = cd.labels || [];
  const datasets = cd.datasets || [];
  const isPie = type === 'pie' || type === 'doughnut';

  // 图例位置兼容
  let legendPosition = 'bottom';
  if (extraOpts?.plugins?.legend?.position === 'top') legendPosition = 'top';
  else if (extraOpts?.plugins?.legend?.position === 'left') legendPosition = 'left';
  else if (extraOpts?.plugins?.legend?.position === 'right') legendPosition = 'right';

  const legend: any = {
    show: true,
    type: 'scroll',
    orient: legendPosition === 'left' || legendPosition === 'right' ? 'vertical' : 'horizontal',
  };
  if (legendPosition === 'bottom') legend.bottom = 0;
  else if (legendPosition === 'top') legend.top = 0;
  else if (legendPosition === 'left') legend.left = 0;
  else if (legendPosition === 'right') legend.right = 0;

  const base = {
    color: '#475569',
    tooltip: { trigger: isPie ? 'item' : 'axis', axisPointer: { type: 'shadow' } },
    legend,
  };

  if (isPie) {
    const ds = datasets[0] || { data: [] };
    const data = (ds.data || []).map((value: any, i: number) => {
      const colorArr = ds.backgroundColor;
      const color = Array.isArray(colorArr) ? colorArr[i % colorArr.length] : colorArr;
      return { name: labels[i], value, itemStyle: color ? { color } : undefined };
    });
    return {
      ...base,
      tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
      series: [
        {
          type: 'pie',
          radius: type === 'doughnut' ? ['40%', '70%'] : '70%',
          center: ['50%', '50%'],
          avoidLabelOverlap: true,
          itemStyle: { borderRadius: type === 'doughnut' ? 6 : 0, borderColor: '#fff', borderWidth: 2 },
          label: { show: type === 'doughnut', formatter: '{b}\n{d}%' },
          labelLine: { show: type === 'doughnut' },
          data,
        },
      ],
    };
  }

  // line / bar
  const yBeginAtZero = extraOpts?.scales?.y?.beginAtZero !== false;
  const series = datasets.map((ds) => {
    const colorArr = ds.backgroundColor;
    const baseSeries: any = {
      name: ds.label,
      type,
      data: ds.data,
      stack: ds.stack,
      itemStyle: {},
    };
    if (Array.isArray(colorArr)) baseSeries.itemStyle.color = colorArr[0];
    else if (colorArr) baseSeries.itemStyle.color = colorArr;

    if (type === 'line') {
      baseSeries.smooth = (ds.tension ?? 0) > 0;
      baseSeries.showSymbol = true;
      if (ds.borderColor) baseSeries.lineStyle = { color: ds.borderColor, type: (ds.borderDash ? 'dashed' : 'solid') };
      if (ds.borderColor && !baseSeries.itemStyle.color) baseSeries.itemStyle.color = ds.borderColor;
      if (ds.fill) {
        const c = ds.borderColor || (Array.isArray(colorArr) ? colorArr[0] : colorArr) || '#1677FF';
        baseSeries.areaStyle = { color: c, opacity: 0.15 };
      }
    } else {
      if (ds.borderColor) baseSeries.itemStyle.borderColor = ds.borderColor;
      if (ds.borderDash) baseSeries.itemStyle.borderType = 'dashed';
    }
    return baseSeries;
  });

  return {
    ...base,
    grid: { left: 8, right: 16, top: 24, bottom: 8, containLabel: true },
    xAxis: { type: 'category', data: labels, axisLine: { lineStyle: { color: '#e2e8f0' } }, axisTick: { show: false } },
    yAxis: {
      type: 'value',
      min: yBeginAtZero ? 0 : undefined,
      splitLine: { lineStyle: { color: 'rgba(0,0,0,0.05)' } },
    },
    series,
  };
}

const option = computed(() => {
  const cd = chartData.value;
  if (!cd || !cd.labels) return null;
  return toOption(chartType.value, cd, chartOptions.value);
});
</script>

<template>
  <div :style="{ height: (height || 260) + 'px', width: '100%' }">
    <VChart v-if="option" :option="option" autoresize />
  </div>
</template>
