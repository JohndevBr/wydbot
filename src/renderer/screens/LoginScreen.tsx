import { type FC, useState, useEffect } from 'react';
import type { ServerChannel } from '@shared/constants/server-channels';
import { ServerSelector } from '../components/login/ServerSelector';
import { LoginForm } from '../components/login/LoginForm';
import { TokenInput } from '../components/login/TokenInput';
import { GateShell } from '../components/login/GateShell';
import { GateStatusFooter } from '../components/login/GateStatusFooter';
import { WarnIcon } from '../components/login/gate-icons';
import { useConnectionStore } from '../stores/connection-store';
import { useUIStore } from '../stores/ui-store';
import { useGameConnection } from '../hooks/use-game-connection';
import { getWydAPI } from '../lib/electron-api';

export const LoginScreen: FC = () => {
  const [servers, setServers] = useState<ServerChannel[]>([]);
  const [selectedChannel, setSelectedChannel] = useState<ServerChannel | null>(null);
  const [token, setToken] = useState('');
  const [loadError, setLoadError] = useState<string | null>(null);
  const status = useConnectionStore((connection) => connection.status);
  const isLoading = useUIStore((ui) => ui.isLoading);
  const { connect } = useGameConnection();

  const isConnecting = status === 'connecting' || isLoading;

  useEffect(() => {
    const load = async (): Promise<void> => {
      try {
        const api = getWydAPI();
        if (!api) {
          setLoadError('API do Electron indisponível (preload).');
          return;
        }
        // IPC errors from main often arrive as plain objects (not Error instances),
        // so instanceof Error is false and we must read .message manually.
        const channels = await api.loadServerlist();
        if (channels?.length) {
          setServers(channels);
          setLoadError(null);
        } else {
          setLoadError('serverlist.bin vazio ou sem canais.');
        }
      } catch (err) {
        console.error('[LoginScreen] loadServerlist failed', err);
        const message =
          err instanceof Error
            ? err.message
            : typeof err === 'object' &&
                err !== null &&
                'message' in err &&
                typeof (err as { message: unknown }).message === 'string'
              ? (err as { message: string }).message
              : String(err);
        // Prefix so it's obvious even when Electron serializes a vague Error.
        setLoadError(
          message
            ? `Falha ao carregar serverlist.bin: ${message}`
            : 'Falha ao carregar serverlist.bin',
        );
      }
    };
    void load();
  }, []);

  const handleLogin = (username: string, password: string) => {
    if (!selectedChannel) return;
    connect(selectedChannel, username, password, token);
    setToken('');
  };

  return (
    <GateShell
      footer={
        <GateStatusFooter
          state={isConnecting ? 'conectando' : 'aguardando login'}
          tone={isConnecting ? 'accent' : 'neutral'}
        />
      }
    >
      <div className="flex w-full flex-col gap-[15px] pb-0.5">
        <ServerSelector
          servers={servers}
          selected={selectedChannel}
          onChange={setSelectedChannel}
        />

        <TokenInput value={token} onChange={setToken} />

        <LoginForm onSubmit={handleLogin} busy={isConnecting} />

        {loadError && (
          <p
            className="flex items-center justify-center gap-1.5 text-center text-xs text-red-400"
            role="alert"
          >
            <WarnIcon width={14} height={14} /> {loadError}
          </p>
        )}
      </div>
    </GateShell>
  );
};
