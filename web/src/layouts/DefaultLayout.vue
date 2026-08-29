<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { useDataStore } from '@/stores/data';
import { useCurrencyStore } from '@/stores/currency';
import { ElMessageBox, ElMessage } from 'element-plus';
import {
  Odometer, DataAnalysis, Money, UserFilled, Goods, Document, Service,
  Box, User, Setting, Files, Menu as MenuIcon, Fold, Expand, ChatDotRound,
} from '@element-plus/icons-vue';
import AiChatPanel from '@/components/AiChatPanel.vue';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const data = useDataStore();
const currency = useCurrencyStore();

const collapsed = ref(false);
const showAi = ref(false);

const navGroups = [
  {
    title: '经营',
    items: [
      { key: 'dashboard', label: '经营看板', icon: Odometer, to: '/dashboard' },
      { key: 'analysis', label: '经营分析', icon: DataAnalysis, children: [
        { key: 'analysis-overview', label: '分析总览', to: '/analysis/overview' },
        { key: 'analysis-customer', label: '客户分析', to: '/analysis/customer' },
        { key: 'analysis-product', label: '商品分析', to: '/analysis/product' },
        { key: 'analysis-contract', label: '合同分析', to: '/analysis/contract' },
        { key: 'analysis-expense', label: '支出分析', to: '/analysis/expense' },
        { key: 'analysis-cash', label: '现金流分析', to: '/analysis/cash' },
      ] },
    ],
  },
  {
    title: '业务管理',
    items: [
      { key: 'entry', label: '收支管理', icon: Money, children: [
        { key: 'entry-add', label: '收支录入', to: '/entry/add' },
        { key: 'entry-query', label: '收支查询', to: '/entry/query' },
      ] },
      { key: 'customer', label: '客户管理', icon: UserFilled, children: [
        { key: 'customer-add', label: '新增客户', to: '/customer/add' },
        { key: 'customer-query', label: '客户列表', to: '/customer/query' },
      ] },
      { key: 'product', label: '商品管理', icon: Goods, children: [
        { key: 'product-add', label: '新增商品', to: '/product/add' },
        { key: 'product-query', label: '商品列表', to: '/product/query' },
      ] },
      { key: 'contract', label: '合同管理', icon: Document, children: [
        { key: 'contract-add', label: '新增合同', to: '/contract/add' },
        { key: 'contract-query', label: '合同列表', to: '/contract/query' },
      ] },
      { key: 'service', label: '服务管理', icon: Service, to: '/service' },
      { key: 'inventory', label: '库存管理', icon: Box, to: '/inventory' },
    ],
  },
  {
    title: '组织',
    items: [
      { key: 'employee', label: '员工管理', icon: User, children: [
        { key: 'emp-roster', label: '员工花名册', to: '/employee/roster' },
        { key: 'emp-history', label: '变更历史', to: '/employee/history' },
        { key: 'emp-hours', label: '工时工资', to: '/employee/hours' },
      ] },
    ],
  },
  {
    title: '系统',
    items: [
      { key: 'settings', label: '经营设置', icon: Setting, children: [
        { key: 'set-dept', label: '部门设置', to: '/settings/dept' },
        { key: 'set-display', label: '显示设置', to: '/settings/display' },
        { key: 'set-misc', label: '杂费支出项', to: '/settings/misc' },
        { key: 'set-types', label: '收支类型', to: '/settings/types' },
      ] },
      { key: 'users', label: '账号管理', icon: User, to: '/users', adminOnly: true },
      { key: 'manual', label: '使用说明书', icon: Files, to: '/manual' },
    ],
  },
];

const pageTitle = computed(() => (route.meta.title as string) || '阿米巴经营数字助手');

const openGroups = ref<string[]>(['经营', '业务管理']);

function toggleGroup(title: string) {
  const i = openGroups.value.indexOf(title);
  if (i >= 0) openGroups.value.splice(i, 1);
  else openGroups.value.push(title);
}

function isActive(to: string) {
  return route.path === to;
}

function onUnauthorized() {
  ElMessage.error('登录已过期，请重新登录');
  auth.logout();
  router.replace('/login');
}

onMounted(async () => {
  window.addEventListener('auth:unauthorized', onUnauthorized);
  if (!auth.user) await auth.fetchCurrentUser();
  if (!data.loaded) await data.refresh();
  if (!currency.loaded) await currency.load();
  // 初始显示币种同步设置
  const saved = data.settings.currency;
  const code = saved === '$' ? 'USD' : saved === '€' ? 'EUR' : 'CNY';
  currency.setCurrency(code);
});

onUnmounted(() => {
  window.removeEventListener('auth:unauthorized', onUnauthorized);
});

function handleLogout() {
  ElMessageBox.confirm('确定要退出登录吗？', '提示', {
    confirmButtonText: '退出',
    cancelButtonText: '取消',
    type: 'warning',
  }).then(() => {
    auth.logout();
    router.replace('/login');
  }).catch(() => {});
}
</script>

<template>
  <div class="flex h-screen overflow-hidden">
    <!-- 侧边栏 -->
    <aside
      class="bg-[#001529] text-white flex flex-col transition-all duration-300"
      :class="collapsed ? 'w-[64px]' : 'w-[232px]'"
    >
      <div class="h-14 flex items-center gap-2 px-4 font-semibold text-base shrink-0">
        <div class="w-8 h-8 rounded-lg bg-gradient-to-br from-[#1677FF] to-[#13C2C2] flex items-center justify-center text-white shrink-0">阿</div>
        <span v-show="!collapsed" class="truncate">阿米巴助手</span>
      </div>

      <nav class="flex-1 overflow-y-auto px-2 py-2 space-y-1">
        <template v-for="group in navGroups" :key="group.title">
          <div v-if="!collapsed" class="px-3 pt-3 pb-1 text-xs text-white/40">{{ group.title }}</div>
          <template v-for="item in group.items" :key="item.key">
            <template v-if="item.adminOnly && !auth.isAdmin">
              <!-- 非 admin 隐藏账号管理 -->
            </template>
            <template v-else-if="item.children">
              <div
                class="flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer hover:bg-white/10 transition"
                :class="{ 'bg-white/10': openGroups.includes(group.title) }"
                @click="toggleGroup(group.title)"
              >
                <span class="flex items-center gap-2">
                  <el-icon :size="18"><component :is="item.icon" /></el-icon>
                  <span v-show="!collapsed">{{ item.label }}</span>
                </span>
                <el-icon v-show="!collapsed" :size="14" class="transition-transform" :class="openGroups.includes(group.title) ? 'rotate-90' : ''"><Expand /></el-icon>
              </div>
              <div v-show="openGroups.includes(group.title)" class="ml-4 border-l border-white/10 pl-2 mt-1 space-y-0.5">
                <router-link
                  v-for="child in item.children"
                  :key="child.key"
                  :to="child.to"
                  class="block px-3 py-1.5 rounded-lg text-sm text-white/70 hover:bg-white/10 hover:text-white transition"
                  :class="{ 'bg-primary/20 text-white': isActive(child.to) }"
                >
                  {{ child.label }}
                </router-link>
              </div>
            </template>
            <template v-else>
              <router-link
                :to="item.to"
                class="flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer hover:bg-white/10 transition"
                :class="{ 'bg-primary text-white': isActive(item.to) }"
                :title="collapsed ? item.label : ''"
              >
                <el-icon :size="18"><component :is="item.icon" /></el-icon>
                <span v-show="!collapsed">{{ item.label }}</span>
              </router-link>
            </template>
          </template>
        </template>
      </nav>
    </aside>

    <!-- 主区域 -->
    <div class="flex-1 flex flex-col overflow-hidden">
      <header class="h-14 bg-white shadow-card flex items-center justify-between px-4 shrink-0">
        <div class="flex items-center gap-3">
          <el-button text @click="collapsed = !collapsed">
            <el-icon :size="18"><component :is="collapsed ? Expand : Fold" /></el-icon>
          </el-button>
          <span class="text-base font-medium text-ink">{{ pageTitle }}</span>
        </div>
        <div class="flex items-center gap-4">
          <span class="text-sm text-ink-sub">
            显示币种：<b class="text-primary">{{ currency.symbol }}</b> {{ currency.rateInfo.name }}
            <span class="text-xs text-ink-sub/70">({{ currency.rateInfo.date }})</span>
          </span>
          <el-button type="primary" plain :icon="ChatDotRound" @click="showAi = true">AI 助手</el-button>
          <el-dropdown>
            <span class="flex items-center gap-2 cursor-pointer outline-none">
              <el-avatar :size="30" class="bg-primary">{{ auth.displayName.charAt(0) }}</el-avatar>
              <span class="text-sm">{{ auth.displayName }}</span>
              <span v-if="auth.companyName" class="text-xs text-ink-sub">（{{ auth.companyName }}）</span>
            </span>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item @click="handleLogout">退出登录</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </header>

      <main class="flex-1 overflow-y-auto p-5 bg-bg">
        <router-view />
      </main>
    </div>

    <!-- AI 对话面板 -->
    <AiChatPanel v-model="showAi" />
  </div>
</template>
