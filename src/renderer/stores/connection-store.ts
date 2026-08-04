import { create } from 'zustand';
import type { ServerChannel } from '@shared/constants/server-channels';

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

interface ConnectionState {
  status: ConnectionStatus;
  selectedChannel: ServerChannel | null;
  errorMessage: string | null;

  setStatus: (status: ConnectionStatus) => void;
  selectChannel: (channel: ServerChannel) => void;
  setError: (message: string) => void;
  reset: () => void;
}

export const useConnectionStore = create<ConnectionState>((set) => ({
  status: 'disconnected',
  selectedChannel: null,
  errorMessage: null,

  setStatus: (status) => set(status === 'error' ? { status } : { status, errorMessage: null }),
  selectChannel: (channel) => set({ selectedChannel: channel }),
  setError: (message) => set({ status: 'error', errorMessage: message }),
  reset: () => set({ status: 'disconnected', selectedChannel: null, errorMessage: null }),
}));
