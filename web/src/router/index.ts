import { createRouter, createWebHistory, RouteRecordRaw } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { ElMessage } from 'element-plus';

const routes: RouteRecordRaw[] = [
  { path: '/login', name: 'login', component: () => import('@/views/LoginView.vue') },
  {
    path: '/',
    component: () => import('@/layouts/DefaultLayout.vue'),
    redirect: '/dashboard',
    children: [
      { path: 'dashboard', name: 'dashboard', component: () => import('@/views/DashboardView.vue'), meta: { title: '经营看板' } },
      { path: 'manual', name: 'manual', component: () => import('@/views/ManualView.vue'), meta: { title: '使用说明书' } },
      { path: 'analysis/overview', name: 'analysis-overview', component: () => import('@/views/analysis/OverviewView.vue'), meta: { title: '经营分析总览' } },
      { path: 'analysis/customer', name: 'analysis-customer', component: () => import('@/views/analysis/CustomerView.vue'), meta: { title: '客户分析' } },
      { path: 'analysis/product', name: 'analysis-product', component: () => import('@/views/analysis/ProductView.vue'), meta: { title: '商品分析' } },
      { path: 'analysis/contract', name: 'analysis-contract', component: () => import('@/views/analysis/ContractView.vue'), meta: { title: '合同分析' } },
      { path: 'analysis/expense', name: 'analysis-expense', component: () => import('@/views/analysis/ExpenseView.vue'), meta: { title: '支出分析' } },
      { path: 'analysis/cash', name: 'analysis-cash', component: () => import('@/views/analysis/CashView.vue'), meta: { title: '现金流分析' } },
      { path: 'entry/add', name: 'entry-add', component: () => import('@/views/business/EntryAddView.vue'), meta: { title: '收支录入' } },
      { path: 'entry/query', name: 'entry-query', component: () => import('@/views/business/EntryQueryView.vue'), meta: { title: '收支查询' } },
      { path: 'customer/add', name: 'customer-add', component: () => import('@/views/business/CustomerAddView.vue'), meta: { title: '新增客户' } },
      { path: 'customer/query', name: 'customer-query', component: () => import('@/views/business/CustomerQueryView.vue'), meta: { title: '客户管理' } },
      { path: 'product/add', name: 'product-add', component: () => import('@/views/business/ProductAddView.vue'), meta: { title: '新增商品' } },
      { path: 'product/query', name: 'product-query', component: () => import('@/views/business/ProductQueryView.vue'), meta: { title: '商品管理' } },
      { path: 'contract/add', name: 'contract-add', component: () => import('@/views/business/ContractAddView.vue'), meta: { title: '新增合同' } },
      { path: 'contract/query', name: 'contract-query', component: () => import('@/views/business/ContractQueryView.vue'), meta: { title: '合同管理' } },
      { path: 'service', name: 'service', component: () => import('@/views/business/ServiceView.vue'), meta: { title: '服务管理' } },
      { path: 'inventory', name: 'inventory', component: () => import('@/views/business/InventoryView.vue'), meta: { title: '库存管理' } },
      { path: 'employee/roster', name: 'emp-roster', component: () => import('@/views/employee/RosterView.vue'), meta: { title: '员工花名册' } },
      { path: 'employee/history', name: 'emp-history', component: () => import('@/views/employee/HistoryView.vue'), meta: { title: '员工变更历史' } },
      { path: 'employee/hours', name: 'emp-hours', component: () => import('@/views/employee/HoursView.vue'), meta: { title: '工时工资' } },
      { path: 'settings/dept', name: 'set-dept', component: () => import('@/views/settings/DeptView.vue'), meta: { title: '部门设置' } },
      { path: 'settings/display', name: 'set-display', component: () => import('@/views/settings/DisplayView.vue'), meta: { title: '显示设置' } },
      { path: 'settings/misc', name: 'set-misc', component: () => import('@/views/settings/MiscView.vue'), meta: { title: '杂费支出项' } },
      { path: 'settings/types', name: 'set-types', component: () => import('@/views/settings/TypesView.vue'), meta: { title: '收支类型' } },
      { path: 'users', name: 'users', component: () => import('@/views/UsersView.vue'), meta: { title: '账号管理', adminOnly: true } },
    ],
  },
  { path: '/:pathMatch(.*)*', redirect: '/dashboard' },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
});

router.beforeEach((to, _from, next) => {
  const auth = useAuthStore();
  if (!auth.isLoggedIn && to.name !== 'login') {
    next('/login');
    return;
  }
  if (auth.isLoggedIn && to.name === 'login') {
    next('/dashboard');
    return;
  }
  if (to.meta.adminOnly && !auth.isAdmin) {
    ElMessage.error('权限不足，仅系统管理员可访问账号管理');
    next('/dashboard');
    return;
  }
  next();
});

export default router;
