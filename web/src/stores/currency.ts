import { defineStore } from 'pinia';
import { Currency } from '@/utils/currency';

export const useCurrencyStore = defineStore('currency', {
  state: () => ({
    displayCurrency: 'CNY' as string,
    rateInfo: Currency.getRateInfo(),
    loaded: false,
  }),
  getters: {
    symbol: (s) => Currency.SYMBOLS[s.displayCurrency] || '¥',
    rate: (s) => s.rateInfo.rate,
  },
  actions: {
    async load() {
      await Currency.fetchRates();
      this.rateInfo = Currency.getRateInfo();
      this.loaded = true;
    },
    setCurrency(code: string) {
      Currency.setDisplayCurrency(code);
      this.displayCurrency = code;
      this.rateInfo = Currency.getRateInfo();
    },
    fmt(v: number) {
      return Currency.fmtMoney(v);
    },
    fmtNum(v: number) {
      return Currency.fmtMoneyNum(v);
    },
    fmtRate(v: number) {
      return Currency.fmtRate(v);
    },
    convert(v: number) {
      return Currency.convert(v);
    },
  },
});
