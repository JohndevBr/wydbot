import { create } from 'zustand';

interface AuthState {
  username: string;
  password: string;
  token: string;
  isAuthenticated: boolean;

  setCredentials: (username: string, password: string) => void;
  setToken: (token: string) => void;
  setAuthenticated: (value: boolean) => void;
  clearSecrets: () => void;
  reset: () => void;
}

const initialState = {
  username: '',
  password: '',
  token: '',
  isAuthenticated: false,
};

export const useAuthStore = create<AuthState>((set) => ({
  ...initialState,

  setCredentials: (username, password) => set({ username, password }),
  setToken: (token) => set({ token }),
  setAuthenticated: (value) => set({ isAuthenticated: value }),
  clearSecrets: () => set({ username: '', password: '', token: '' }),
  reset: () => set(initialState),
}));
