/**
 * calculator.ts — 展示辅助计算（指标权威来源为后端 /api/analysis）
 * 仅在局部展示（如工时工资估算）时调用，不作为看板/分析指标权威来源。
 */
import type { Transaction, Employee, WorkHour } from '@/api/types';

const pad = (n: number) => String(n).padStart(2, '0');
const lastDayOf = (y: number, mIdx: number) => new Date(y, mIdx + 1, 0).getDate();

export function periodRange(period: string) {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  if (period === 'lastMonth') {
    const d = new Date(y, m - 1, 1);
    const ly = d.getFullYear(), lm = d.getMonth();
    return {
      start: `${ly}-${pad(lm + 1)}-01`,
      end: `${ly}-${pad(lm + 1)}-${pad(lastDayOf(ly, lm))}`,
      label: `${ly}年${lm + 1}月`,
      granularity: 'day',
    };
  }
  if (period === 'year') {
    return {
      start: `${y}-01-01`,
      end: `${y}-${pad(m + 1)}-${pad(lastDayOf(y, m))}`,
      label: `${y}年1月 ~ ${y}年${m + 1}月`,
      granularity: 'month',
    };
  }
  if (period === 'lastYear') {
    const ly = y - 1;
    return { start: `${ly}-01-01`, end: `${ly}-12-31`, label: `${ly}年`, granularity: 'month' };
  }
  return {
    start: `${y}-${pad(m + 1)}-01`,
    end: `${y}-${pad(m + 1)}-${pad(lastDayOf(y, m))}`,
    label: `${y}年${m + 1}月`,
    granularity: 'day',
  };
}

export function resolveRange(opt: { quick?: string; startMonth?: string; endMonth?: string }) {
  opt = opt || {};
  const sm = (opt.startMonth || '').trim();
  const em = (opt.endMonth || '').trim();
  if (opt.quick === 'custom' && sm && em) {
    let [sy, smn] = sm.split('-').map(Number);
    let [ey, emn] = em.split('-').map(Number);
    if (sy > ey || (sy === ey && smn > emn)) {
      [sy, ey] = [ey, sy];
      [smn, emn] = [emn, smn];
    }
    const sameMonth = sy === ey && smn === emn;
    return {
      start: `${sy}-${pad(smn)}-01`,
      end: `${ey}-${pad(emn)}-${pad(lastDayOf(ey, emn - 1))}`,
      label: sameMonth ? `${sy}年${smn}月` : `${sy}年${smn}月 ~ ${ey}年${emn}月`,
      granularity: sameMonth ? 'day' : 'month',
    };
  }
  return periodRange(opt.quick || 'month');
}

export function sumByType(txs: Transaction[], type: string): number {
  return txs.filter((t) => t.type === type).reduce((s, t) => s + Math.abs(t.amount), 0);
}

/** 估算在岗员工工时工资（展示辅助，非权威指标） */
export function calcWorkSalary(workHours: WorkHour[], employees: Employee[]): number {
  let total = 0;
  workHours.forEach((wh) => {
    const emp = employees.find((e) => e.id === wh.employee_id);
    if (emp && emp.status !== 'left') total += wh.hours * (emp.hourly_rate || 0);
  });
  return total;
}

export function fmtHour(v: number): string {
  return Math.round(v * 10) / 10 + ' h';
}
