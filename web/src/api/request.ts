/**
 * request.ts — 统一 API 请求封装（替代原 public/js/api.js）
 * 契约保持与后端一致：/api 基址、Bearer token、{error} 错误结构。
 */
const BASE = '/api';

function getToken(): string {
  return localStorage.getItem('amoeba_token') || '';
}

export interface ApiRequestOptions {
  url: string;
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  body?: unknown;
  signal?: AbortSignal;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function request<T = any>(opts: ApiRequestOptions): Promise<T> {
  const { url, method = 'GET', body, signal } = opts;
  const res = await fetch(BASE + url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + getToken(),
    },
    body: body && method !== 'GET' ? JSON.stringify(body) : undefined,
    signal,
  });

  if (res.status === 401) {
    localStorage.removeItem('amoeba_token');
    window.dispatchEvent(new CustomEvent('auth:unauthorized'));
    throw new ApiError('登录已过期', 401);
  }

  const text = await res.text();
  let data: any;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { error: text };
  }

  if (!res.ok) {
    throw new ApiError(data.error || `请求失败 (${res.status})`, res.status);
  }
  return data as T;
}

export const api = {
  get: <T = any>(url: string, signal?: AbortSignal) => request<T>({ url, method: 'GET', signal }),
  post: <T = any>(url: string, body?: unknown, signal?: AbortSignal) =>
    request<T>({ url, method: 'POST', body, signal }),
  put: <T = any>(url: string, body?: unknown, signal?: AbortSignal) =>
    request<T>({ url, method: 'PUT', body, signal }),
  patch: <T = any>(url: string, body?: unknown, signal?: AbortSignal) =>
    request<T>({ url, method: 'PATCH', body, signal }),
  del: <T = any>(url: string, signal?: AbortSignal) => request<T>({ url, method: 'DELETE', signal }),
  getToken,
};
