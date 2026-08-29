import { defineStore } from 'pinia';
import { authApi } from '@/api/modules';
import type { User } from '@/api/types';

interface AuthState {
  token: string;
  user: User | null;
}

export const useAuthStore = defineStore('auth', {
  state: (): AuthState => ({
    token: localStorage.getItem('amoeba_token') || '',
    user: null,
  }),
  getters: {
    isLoggedIn: (s) => !!s.token,
    isAdmin: (s) => !!s.user && s.user.username === 'admin',
    displayName: (s) => s.user?.display_name || s.user?.username || '',
    companyName: (s) => s.user?.company_name || '',
  },
  actions: {
    async login(username: string, password: string) {
      const data = await authApi.login(username, password);
      this.token = data.token;
      this.user = data.user;
      localStorage.setItem('amoeba_token', data.token);
    },
    async fetchCurrentUser() {
      try {
        const data = await authApi.me();
        this.user = data.user;
        return data.user;
      } catch {
        return null;
      }
    },
    logout() {
      this.token = '';
      this.user = null;
      localStorage.removeItem('amoeba_token');
    },
  },
});
