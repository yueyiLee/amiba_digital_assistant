import { api } from './request';
import type {
  User, Transaction, Customer, Product, InventoryItem, Contract,
  ServiceItem, Employee, WorkHour, Settings, RateInfo,
} from './types';

// ===== 认证 =====
export const authApi = {
  login: (username: string, password: string) =>
    api.post<{ token: string; user: User }>('/auth/login', { username, password }),
  me: () => api.get<{ user: User }>('/auth/me'),
  changePassword: (oldPassword: string, newPassword: string) =>
    api.put('/auth/password', { oldPassword, newPassword }),
};

// ===== 收支 =====
export const transactionApi = {
  list: (params?: Record<string, any>) => {
    const qs = params ? '?' + new URLSearchParams(params).toString() : '';
    return api.get<any[]>('/transactions' + qs);
  },
  create: (data: Partial<Transaction>) => api.post<Transaction>('/transactions', data),
  update: (id: number, data: Partial<Transaction>) => api.put<Transaction>(`/transactions/${id}`, data),
  remove: (id: number) => api.del(`/transactions/${id}`),
};

export const expenseTypeApi = {
  list: () => api.get<{ name: string; direction: string; link_customer?: boolean; link_product?: boolean; link_cat?: string; enabled?: boolean }[]>('/expense-types'),
};
export const expenseItemApi = {
  list: (kind?: string) => api.get<{ id: number; name: string; kind: string }[]>('/expense-items' + (kind ? '?kind=' + kind : '')),
};
export const contractApi2 = {
  suggest: (params: Record<string, any>) => {
    const qs = params ? '?' + new URLSearchParams(params).toString() : '';
    return api.get<any[]>('/contracts/suggest' + qs);
  },
};

// ===== 客户 =====
export const customerApi = {
  list: () => api.get<Customer[]>('/customers'),
  create: (data: Partial<Customer>) => api.post<Customer>('/customers', data),
  update: (id: number, data: Partial<Customer>) => api.put<Customer>(`/customers/${id}`, data),
  remove: (id: number) => api.del(`/customers/${id}`),
};

// ===== 商品 =====
export const productApi = {
  list: () => api.get<Product[]>('/products'),
  create: (data: Partial<Product>) => api.post<Product>('/products', data),
  update: (id: number, data: Partial<Product>) => api.put<Product>(`/products/${id}`, data),
  remove: (id: number) => api.del(`/products/${id}`),
};

// ===== 库存 =====
export const inventoryApi = {
  list: () => api.get<InventoryItem[]>('/inventory'),
  create: (data: Partial<InventoryItem>) => api.post<InventoryItem>('/inventory', data),
  update: (id: number, data: Partial<InventoryItem>) => api.put<InventoryItem>(`/inventory/${id}`, data),
  remove: (id: number) => api.del(`/inventory/${id}`),
};

// ===== 合同 =====
export const contractApi = {
  list: () => api.get<Contract[]>('/contracts'),
  create: (data: Partial<Contract>) => api.post<Contract>('/contracts', data),
  update: (id: number, data: Partial<Contract>) => api.put<Contract>(`/contracts/${id}`, data),
  remove: (id: number) => api.del(`/contracts/${id}`),
};

// ===== 服务 =====
export const serviceApi = {
  list: () => api.get<ServiceItem[]>('/services'),
  create: (data: Partial<ServiceItem>) => api.post<ServiceItem>('/services', data),
  update: (id: number, data: Partial<ServiceItem>) => api.put<ServiceItem>(`/services/${id}`, data),
  remove: (id: number) => api.del(`/services/${id}`),
};

// ===== 员工 / 工时 =====
export const employeeApi = {
  list: () => api.get<Employee[]>('/employees'),
  create: (data: Partial<Employee>) => api.post<Employee>('/employees', data),
  update: (id: number, data: Partial<Employee>) => api.put<Employee>(`/employees/${id}`, data),
  remove: (id: number) => api.del(`/employees/${id}`),
  setStatus: (id: number, payload: { status: string; leave_date?: string; note?: string; position?: string; hourly_rate?: number; changed_date?: string }) =>
    api.patch(`/employees/${id}/status`, payload),
  workHours: (month?: string) => api.get('/workhours' + (month ? '?month=' + month : '')),
  upsertWorkHours: (employee_id: number, hours: number, month: string) =>
    api.post('/workhours', { employee_id, hours, month }),
  statusHistoryAll: () => api.get('/employee-status-history-all'),
};

export const salaryApi = {
  list: () => api.get('/salaries'),
  create: (employee_id: number, amount: number, month: string) => api.post('/salaries', { employee_id, amount, month }),
  remove: (id: number) => api.del(`/salaries/${id}`),
};

// ===== 设置 =====
export const settingsApi = {
  get: () => api.get<Settings>('/settings'),
  update: (data: Partial<Settings>) => api.put<Settings>('/settings', data),
  categories: () => api.get('/categories'),
};

// 杂费支出项
export const expenseItemApi2 = {
  list: (kind?: string) => api.get('/expense-items' + (kind ? '?kind=' + kind : '')),
  create: (data: { name: string; kind: string }) => api.post('/expense-items', data),
  update: (id: number, data: { name: string }) => api.put(`/expense-items/${id}`, data),
  remove: (id: number) => api.del(`/expense-items/${id}`),
};

// 收支类型
export const expenseTypeApi2 = {
  list: () => api.get('/expense-types'),
  create: (data: any) => api.post('/expense-types', data),
  update: (id: number, data: any) => api.put(`/expense-types/${id}`, data),
  remove: (id: number) => api.del(`/expense-types/${id}`),
};

// ===== 用户（账号管理，admin 专属）=====
export const userApi = {
  list: () => api.get<User[]>('/users'),
  create: (data: Partial<User>) => api.post<User>('/users', data),
  update: (id: number, data: Partial<User>) => api.put<User>(`/users/${id}`, data),
  remove: (id: number) => api.del(`/users/${id}`),
};

// ===== 汇率 =====
export const exchangeApi = {
  rate: () => api.get<RateInfo>('/exchange/rate?base=CNY'),
};

// ===== 分析（指标权威来源为后端）=====
export const analysisApi = {
  overview: (params?: Record<string, any>) => {
    const qs = params ? '?' + new URLSearchParams(params).toString() : '';
    return api.get('/analysis/overview' + qs);
  },
  customer: (params?: Record<string, any>) => {
    const qs = params ? '?' + new URLSearchParams(params).toString() : '';
    return api.get('/analysis/customer' + qs);
  },
  product: (params?: Record<string, any>) => {
    const qs = params ? '?' + new URLSearchParams(params).toString() : '';
    return api.get('/analysis/product' + qs);
  },
  contract: (params?: Record<string, any>) => {
    const qs = params ? '?' + new URLSearchParams(params).toString() : '';
    return api.get('/analysis/contract' + qs);
  },
  expense: (params?: Record<string, any>) => {
    const qs = params ? '?' + new URLSearchParams(params).toString() : '';
    return api.get('/analysis/expense' + qs);
  },
  cash: (params?: Record<string, any>) => {
    const qs = params ? '?' + new URLSearchParams(params).toString() : '';
    return api.get('/analysis/cash' + qs);
  },
  cockpit: (params?: Record<string, any>) => {
    const qs = params ? '?' + new URLSearchParams(params).toString() : '';
    return api.get('/analysis/cockpit' + qs);
  },
  dailyTrend: (params?: Record<string, any>) => {
    const qs = params ? '?' + new URLSearchParams(params).toString() : '';
    return api.get('/analysis/daily-trend' + qs);
  },
  productSales: (params?: Record<string, any>) => {
    const qs = params ? '?' + new URLSearchParams(params).toString() : '';
    return api.get('/analysis/product-sales' + qs);
  },
  productPurchase: (params?: Record<string, any>) => {
    const qs = params ? '?' + new URLSearchParams(params).toString() : '';
    return api.get('/analysis/product-purchase' + qs);
  },
  amoeba: (params?: Record<string, any>) => {
    const qs = params ? '?' + new URLSearchParams(params).toString() : '';
    return api.get('/analysis/amoeba' + qs);
  },
};
