'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { CrmUser } from '@/types';

interface AuthState {
  token: string | null;
  user: CrmUser | null;
  setAuth: (token: string, user: CrmUser) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      setAuth: (token, user) => set({ token, user }),
      logout: () => set({ token: null, user: null }),
    }),
    { name: 'crm_auth' },
  ),
);
