import { create } from 'zustand';

export const ROLES = ['ADMIN', 'STAFF'] as const;
export type Role = (typeof ROLES)[number];

const DEFAULT_ROLE: Role = 'ADMIN';
const DEFAULT_USERNAME = 'alice';

interface AuthState {
  role: Role;
  username: string;
  setRole: (role: Role) => void;
}

/** Simulated auth — role is toggled from the header (per test requirement #8). */
export const useAuthStore = create<AuthState>((set) => ({
  role: DEFAULT_ROLE,
  username: DEFAULT_USERNAME,
  setRole: (role) => set({ role }),
}));

export function usePermission() {
  const role = useAuthStore((s) => s.role);
  return {
    role,
    canDelete: role === 'ADMIN',
    seesAllDocuments: role === 'ADMIN',
  };
}
