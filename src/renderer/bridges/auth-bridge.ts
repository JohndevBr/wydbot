import type { WydBotAPI } from '@shared/ipc/ipc-api';
import { useAuthStore } from '../stores/auth-store';
import { useCharlistStore } from '../stores/charlist-store';
import { useConnectionStore } from '../stores/connection-store';
import { useReconnectStore } from '../stores/reconnect-store';
import { useUIStore } from '../stores/ui-store';
import { gameApi } from '../lib/game-api';
import {
  isReconnectOwned,
  isReconnectSuppressingDisconnect,
  onLoginFailedDuringReconnect,
  onReconnectConnectionError,
  onReconnectSocketConnected,
  onTokenAcceptedDuringReconnect,
  onUnexpectedDisconnect,
  shouldHandleDisconnect,
} from '../lib/reconnect-controller';
import { isBagArmed, RECONNECT_FAIL } from '../lib/reconnect-helpers';
import { logger } from '../lib/logger';
import { getServerMessage } from '../lib/strdef-lookup';

export const setupAuthBridge = (api: WydBotAPI): (() => void)[] => {
  const unsubs: (() => void)[] = [];

  unsubs.push(
    api.onConnectionStatus((status) => {
      logger.log(`[BRIDGE] Connection status: ${status}`);

      if (status === 'connected') {
        useConnectionStore.getState().setStatus('connected');

        if (isReconnectOwned()) {
          onReconnectSocketConnected();
          const bag = useReconnectStore.getState().getActiveBag();
          if (!bag || !isBagArmed(bag)) {
            logger.warn('[BRIDGE] reconnect connected but bag incomplete');
            onLoginFailedDuringReconnect(RECONNECT_FAIL.CREDENTIALS);
            return;
          }
          logger.log('[BRIDGE] Reconnect: sending login from bag…');
          gameApi.login(bag.username, bag.password);
          return;
        }

        const { username, password } = useAuthStore.getState();
        if (username && password) {
          logger.log('[BRIDGE] Sending login packet...');
          gameApi.login(username, password);
          useAuthStore.getState().setCredentials(username, '');
        }
      } else if (status === 'disconnected') {
        if (shouldHandleDisconnect() || isReconnectOwned()) {
          logger.log('[BRIDGE] disconnected → reconnect controller');
          if (!isReconnectOwned()) {
            useAuthStore.getState().reset();
          }
          useConnectionStore.getState().setStatus('disconnected');
          useUIStore.getState().setLoading(false);
          onUnexpectedDisconnect();
          return;
        }

        if (useReconnectStore.getState().phase === 'failed') {
          logger.log('[BRIDGE] disconnected → phase=failed (stay on reconnect-failed)');
          useConnectionStore.getState().setStatus('disconnected');
          useUIStore.getState().setLoading(false);
          return;
        }

        logger.log('[BRIDGE] disconnected → login (reconnect not armed)');
        useConnectionStore.getState().reset();
        useAuthStore.getState().reset();
        useUIStore.getState().setLoading(false);
        useUIStore.getState().setScreen('login');
      } else if (status === 'error') {
        if (isReconnectOwned()) {
          if (onReconnectConnectionError()) return;
          if (isReconnectSuppressingDisconnect()) return;
          onLoginFailedDuringReconnect(RECONNECT_FAIL.CONNECTION_ERROR);
          return;
        }
        useConnectionStore.getState().setError('Connection error');
        useUIStore.getState().setLoading(false);
      }
    }),
  );

  unsubs.push(
    api.onLoginSuccess((data) => {
      logger.log('[BRIDGE] Login successful');
      useAuthStore.getState().setAuthenticated(true);
      useCharlistStore.getState().setSelChar(data.selChar);

      if (isReconnectOwned()) {
        const bag = useReconnectStore.getState().getActiveBag();
        const token = bag?.token ?? '';
        logger.log(`[BRIDGE] Reconnect: auto-sending token (length=${token.length})`);
        gameApi.submitToken(token);
        return;
      }

      const { token } = useAuthStore.getState();
      logger.log(`[BRIDGE] Auto-sending token (length=${token.length})`);
      gameApi.submitToken(token);
      useAuthStore.getState().setToken('');
    }),
  );

  unsubs.push(
    api.onServerMessage((data) => {
      const isPopup = data.subtype === 0 || data.subtype === 4;
      if (!isPopup) return;

      const screen = useUIStore.getState().currentScreen;

      if (
        screen === 'login' ||
        screen === 'charlist' ||
        screen === 'reconnecting' ||
        isReconnectOwned()
      ) {
        logger.warn(`[SERVER] Login error: code=${data.code}`);
        if (isReconnectOwned()) {
          onLoginFailedDuringReconnect(`Login failed (code: ${data.code})`);
          return;
        }
        useConnectionStore.getState().setError(`Login failed (code: ${data.code})`);
        useUIStore.getState().setLoading(false);
        return;
      }

      logger.warn(
        `[SERVER] In-game message: ${getServerMessage(data.code)} (code=${data.code}, subtype=${data.subtype})`,
      );
    }),
  );

  unsubs.push(
    api.onTokenResponse((success) => {
      if (success) {
        useAuthStore.getState().clearSecrets();
        if (isReconnectOwned()) {
          useUIStore.getState().setLoading(false);
          onTokenAcceptedDuringReconnect();
          return;
        }
        logger.log('[BRIDGE] Token accepted, showing char list');
        useUIStore.getState().setScreen('charlist');
        useUIStore.getState().setLoading(false);
      } else {
        logger.warn('[SERVER] Token incorrect');
        useUIStore.getState().setLoading(false);
        if (isReconnectOwned()) {
          onLoginFailedDuringReconnect(RECONNECT_FAIL.TOKEN_REJECT);
        }
      }
    }),
  );

  return unsubs;
};
