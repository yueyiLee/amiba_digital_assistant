import { exchangeApi } from '@/api/modules';
import type { RateInfo } from '@/api/types';

/**
 * currency.ts — 汇率管理与币种转换（复用原 public/js/currency.js 逻辑）
 * 金额以 CNY 基准存储，显示按当前币种实时折算。
 */
const BASE = 'CNY';
const SYMBOLS: Record<string, string> = { CNY: '¥', USD: '$', EUR: '€' };
const NAMES: Record<string, string> = { CNY: '人民币', USD: '美元', EUR: '欧元' };
const DEFAULT_RATES: Record<string, number> = { CNY: 1, USD: 0.1475, EUR: 0.1288 };

let rates: Record<string, number> = { ...DEFAULT_RATES };
let rateDate = '加载中...';
let rateSource = '';
let isRealtime = false;
let displayCurrency = 'CNY';
let loaded = false;

async function fetchRates(): Promise<void> {
  try {
    const data: RateInfo = await exchangeApi.rate();
    rates = data.rates;
    rateDate = data.date;
    rateSource = data.source;
    isRealtime = data.isRealtime;
    loaded = true;
  } catch {
    rateDate = '内置参考汇率';
    rateSource = '离线模式';
    isRealtime = false;
    loaded = true;
  }
}

function setDisplayCurrency(code: string): void {
  displayCurrency = code;
}

function getDisplayCurrency(): string {
  return displayCurrency;
}

function getSymbol(): string {
  return SYMBOLS[displayCurrency] || '¥';
}

function getName(): string {
  return NAMES[displayCurrency] || displayCurrency;
}

function getRate(): number {
  return rates[displayCurrency] || 1;
}

function getRateInfo() {
  return {
    currency: displayCurrency,
    symbol: getSymbol(),
    name: getName(),
    rate: getRate(),
    date: rateDate,
    source: rateSource,
    isRealtime,
    base: BASE,
  } as RateInfo;
}

function convert(amount: number): number {
  if (displayCurrency === BASE) return amount;
  return amount * (rates[displayCurrency] || 1);
}

function fmtMoney(v: number): string {
  const sign = v < 0 ? '-' : '';
  const converted = convert(Math.abs(v));
  return (
    sign +
    getSymbol() +
    ' ' +
    converted.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  );
}

function fmtMoneyNum(v: number): string {
  const sign = v < 0 ? '-' : '';
  const converted = convert(Math.abs(v));
  return (
    sign +
    converted.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  );
}

function fmtRate(v: number): string {
  const converted = convert(v);
  return (
    getSymbol() +
    ' ' +
    converted.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) +
    '/h'
  );
}

function isLoaded(): boolean {
  return loaded;
}

export const Currency = {
  BASE,
  SYMBOLS,
  NAMES,
  fetchRates,
  setDisplayCurrency,
  getDisplayCurrency,
  getSymbol,
  getName,
  getRate,
  getRateInfo,
  convert,
  fmtMoney,
  fmtMoneyNum,
  fmtRate,
  isLoaded,
};
