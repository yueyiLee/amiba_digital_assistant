/**
 * export.ts — CSV / JSON 导出（复用原 public/js/export.js 逻辑）
 * 仅支持 CSV 与 JSON 两种格式，不依赖 xlsx。
 */
function download(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime + ';charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function toCSV(rows: any[], columns?: { key: string; label: string }[]): string {
  if (!rows.length) return '';
  const cols = columns || Object.keys(rows[0]).map((k) => ({ key: k, label: k }));
  const header = cols.map((c) => c.label).join(',');
  const body = rows
    .map((r) =>
      cols
        .map((c) => {
          const v = r[c.key];
          const s = v == null ? '' : String(v);
          return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
        })
        .join(','),
    )
    .join('\n');
  return '﻿' + header + '\n' + body;
}

export function exportData(
  rows: any[],
  format: 'csv' | 'json',
  filename = 'export',
  columns?: { key: string; label: string }[],
) {
  if (format === 'json') {
    download(filename + '.json', JSON.stringify(rows, null, 2), 'application/json');
  } else {
    download(filename + '.csv', toCSV(rows, columns), 'text/csv');
  }
}
