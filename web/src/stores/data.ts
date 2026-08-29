import { defineStore } from 'pinia';
import {
  transactionApi, customerApi, productApi, inventoryApi, contractApi,
  serviceApi, employeeApi, settingsApi, userApi, expenseItemApi2, expenseTypeApi2,
} from '@/api/modules';

interface DataState {
  transactions: any[];
  customers: any[];
  products: any[];
  inventory: any[];
  employees: any[];
  workHours: any[];
  contracts: any[];
  services: any[];
  settings: any;
  categories: any[];
  users: any[];
  expenseItems: any[];
  expenseTypes: any[];
  loaded: boolean;
}

export const useDataStore = defineStore('data', {
  state: (): DataState => ({
    transactions: [],
    customers: [],
    products: [],
    inventory: [],
    employees: [],
    workHours: [],
    contracts: [],
    services: [],
    settings: {},
    categories: [],
    users: [],
    expenseItems: [],
    expenseTypes: [],
    loaded: false,
  }),
  getters: {
    unitList: (s) => {
      try {
        return JSON.parse(s.settings.units || '["全公司"]');
      } catch {
        return ['全公司'];
      }
    },
    activeUnits: (s) => {
      try {
        return JSON.parse(s.settings.active_units || '["全公司"]');
      } catch {
        return ['全公司'];
      }
    },
    customerOptions: (s) => s.customers.map((c: any) => ({ id: c.id, name: c.name })),
    productOptions: (s) => s.products.map((p: any) => ({ id: p.id, name: p.name })),
  },
  actions: {
    async refresh() {
      const [
        transactions, customers, products, inventory,
        employees, workHours, contracts, settings, categories, users, expenseItems, expenseTypes,
        services,
      ] = await Promise.all([
        transactionApi.list(),
        customerApi.list(),
        productApi.list(),
        inventoryApi.list(),
        employeeApi.list(),
        employeeApi.workHours(),
        contractApi.list(),
        settingsApi.get(),
        settingsApi.categories(),
        userApi.list().catch(() => []),
        expenseItemApi2.list(),
        expenseTypeApi2.list(),
        serviceApi.list(),
      ]);
      this.transactions = (transactions as any).items || (transactions as any) || [];
      this.customers = customers as any;
      this.products = products as any;
      this.inventory = inventory as any;
      this.employees = employees as any;
      this.workHours = workHours as any;
      this.contracts = contracts as any;
      this.settings = settings as any;
      this.categories = categories as any;
      this.users = users as any;
      this.expenseItems = expenseItems as any;
      this.expenseTypes = expenseTypes as any;
      this.services = services as any;
      this.loaded = true;
    },
  },
});
