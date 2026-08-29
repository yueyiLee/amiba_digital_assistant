<script setup lang="ts">
import PageContainer from '@/components/PageContainer.vue';

const sections = [
  { title: '快速开始', items: ['使用管理员账号登录后进入「经营看板」。', '首次使用请在「经营设置 → 部门设置」中开启阿米巴核算并添加经营单元。', '在「收支录入」中按引导逐笔录入收入与支出。'] },
  { title: '收支管理', items: ['收支录入：选择方向、交易类型，系统自动提示是否关联客户 / 商品 / 合同。', '合同关联：材料采购、委托加工、现金支出、销售收入、现金收入 可关联对应合同，便于应收账款追踪。', '收支查询：支持按方向、类型、日期、客户、金额区间筛选，并支持 CSV 导出。'] },
  { title: '经营分析', items: ['看板与「经营分析」六大页面均基于后端实时计算，指标口径统一。', '支持按「本月 / 本年」切换周期，金额按「显示设置」中的币种实时汇率折算。', '预警面板会提示应收账款逾期、合同到期、支出超阈值等风险项。'] },
  { title: '阿米巴核算', items: ['在「部门设置」开启阿米巴后，可按单元分账核算附加价值与单位时间附加价值。', '「员工管理」中录入工时后，可查看各单元人工成本与利润贡献。'] },
  { title: 'AI 经营助手', items: ['点击右上角「AI 助手」打开对话面板，可自然语言查询数据、录入记录、分析经营。', '助手会调用工具实时读取业务数据并以流式回复。'] },
  { title: '显示与导出', items: ['「显示设置」可切换默认显示币种（人民币 / 美元 / 欧元）与导出格式（CSV / JSON）。', '所有列表页均支持导出，金额已按当前币种折算。'] },
];
</script>

<template>
  <PageContainer title="使用说明书" subtitle="阿米巴经营数字助手 · 操作指引">
    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <el-card v-for="s in sections" :key="s.title" shadow="hover" class="hover-card">
        <template #header><span class="font-medium flex items-center gap-2"><span class="w-1.5 h-4 rounded bg-primary"></span>{{ s.title }}</span></template>
        <ol class="space-y-2 list-decimal list-inside text-sm text-ink-sub">
          <li v-for="(it, i) in s.items" :key="i">{{ it }}</li>
        </ol>
      </el-card>
    </div>
  </PageContainer>
</template>
