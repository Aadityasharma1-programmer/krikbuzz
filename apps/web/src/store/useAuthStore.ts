'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { UserPublic } from '@krikbuzz/shared';

interface AuthState {
  token: string | null;
  user: UserPublic | null;
  hydrated: boolean;
  setSession: (token: string, user: UserPublic) => void;
  clearSession: () => void;
  setHydrated: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      hydrated: false,
      setSession: (token, user) => set({ token, user }),
      clearSession: () => set({ token: null, user: null }),
      setHydrated: () => set({ hydrated: true }),
    }),
    {
      name: 'krikbuzz-auth',
      onRehydrateStorage: () => (state) => {
        state?.setHydrated();
      },
    }
  )
);
