// 通用业务数据类型（与后端 /api 响应结构对齐）

export interface User {
  id: number;
  username: string;
  display_name?: string;
  company_name?: string;
  role?: string;
  password?: string;
}

export interface Transaction {
  id: number;
  date: string;
  type: string;
  amount: number;
  unit?: string;
  note?: string;
  customer_id?: number | null;
  product_id?: number | null;
  contract_id?: number | null;
  category?: string | null;
  [key: string]: any;
}

export interface Customer {
  id: number;
  name: string;
  contact?: string;
  phone?: string;
  [key: string]: any;
}

export interface Product {
  id: number;
  name: string;
  spec?: string;
  [key: string]: any;
}

export interface InventoryItem {
  id: number;
  sku?: string;
  product_id?: number | null;
  name?: string;
  quantity: number;
  unit_value?: number;
  [key: string]: any;
}

export interface Contract {
  id: number;
  code?: string;
  name?: string;
  customer_id?: number;
  amount?: number;
  status?: string;
  [key: string]: any;
}

export interface ServiceItem {
  id: number;
  name: string;
  reference_cost?: number;
  [key: string]: any;
}

export interface Employee {
  id: number;
  name: string;
  department?: string;
  hourly_rate?: number;
  status?: string;
  [key: string]: any;
}

export interface WorkHour {
  id: number;
  employee_id: number;
  month: string;
  hours: number;
  [key: string]: any;
}

export interface Settings {
  units?: string;
  active_units?: string;
  currency?: string;
  [key: string]: any;
}

export interface RateInfo {
  currency: string;
  symbol: string;
  name: string;
  rates: Record<string, number>;
  rate: number;
  date: string;
  source: string;
  isRealtime: boolean;
  base: string;
}
